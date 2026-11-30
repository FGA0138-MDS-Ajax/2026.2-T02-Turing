import { ComponentFixture, TestBed } from '@angular/core/testing';
import * as L from 'leaflet';
import { GeometriaRota, OrigemRota, ParadaRota } from '../../models/rota.model';
import { MapaRotaComponent } from './mapa-rota.component';

describe('MapaRotaComponent', () => {
    let component: MapaRotaComponent;
    let fixture: ComponentFixture<MapaRotaComponent>;
    let mapa: jasmine.SpyObj<L.Map>;
    let camada: jasmine.SpyObj<L.LayerGroup>;
    let camadaTiles: jasmine.SpyObj<L.TileLayer>;
    let linha: jasmine.SpyObj<L.Polyline>;
    let marcador: jasmine.SpyObj<L.Marker>;

    let origemRotaMock: OrigemRota;
    let paradaRotaMock: ParadaRota;
    let geometriaRotaMock: GeometriaRota;

    function criarMocks() {
        origemRotaMock = {
            id_destino: 1,
            endereco: 'Origem',
            latitude: -15.78,
            longitude: -47.93
        }

        paradaRotaMock = {
            ordem: 1,
            id_destino: 2,
            endereco: 'Destino',
            latitude: -15.80,
            longitude: -47.90,
            janela_inicio: '08:00',
            janela_fim: '10:00',
            chegada_prevista: '08:30',
            atendimento_previsto: '08:30',
            saida_prevista: '08:45',
            espera_min: 0
        }

        geometriaRotaMock = {
            type: 'LineString',
            coordinates: [
                [-47.93, -15.78],
                [-47.90, -15.80]
            ]
        }
    }

    beforeEach(async () => {
        criarMocks();

        mapa = jasmine.createSpyObj<L.Map>(
            'mapa',
            ['invalidateSize', 'setView', 'fitBounds', 'remove']
        );
        camada = jasmine.createSpyObj<L.LayerGroup>(
            'camada',
            ['addTo', 'clearLayers']
        );
        camadaTiles = jasmine.createSpyObj<L.TileLayer>(
            'camadaTiles',
            ['addTo']
        );
        linha = jasmine.createSpyObj<L.Polyline>('linha', ['addTo']);
        marcador = jasmine.createSpyObj<L.Marker>(
            'marcador',
            ['bindPopup', 'addTo']
        );

        camada.addTo.and.returnValue(camada);
        camadaTiles.addTo.and.returnValue(camadaTiles);
        linha.addTo.and.returnValue(linha);
        marcador.bindPopup.and.returnValue(marcador);
        marcador.addTo.and.returnValue(marcador);

        spyOn(L, 'map').and.returnValue(mapa);
        spyOn(L, 'tileLayer').and.returnValue(camadaTiles);
        spyOn(L, 'layerGroup').and.returnValue(camada);
        spyOn(L, 'polyline').and.returnValue(linha);
        spyOn(L, 'marker').and.returnValue(marcador);

        await TestBed.configureTestingModule({
            imports: [MapaRotaComponent]
        }).compileComponents();
    });

    function criarComponente(): void {
        fixture = TestBed.createComponent(MapaRotaComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    }

    it('cria o mapa e configura as camadas ao inicializar', () => {
        criarComponente();

        expect(component).toBeTruthy();
        expect(L.map).toHaveBeenCalledWith(
            jasmine.any(HTMLElement),
            { scrollWheelZoom: false }
        );
        expect(L.tileLayer).toHaveBeenCalledWith(
            'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
            jasmine.objectContaining({ maxZoom: 19 })
        );
        expect(camadaTiles.addTo).toHaveBeenCalledWith(mapa);
        expect(camada.addTo).toHaveBeenCalledWith(mapa);
        expect(camada.clearLayers).toHaveBeenCalled();
    });

    it('desenha a geometria e os marcadores para origem e paradas validas', () => {
        fixture = TestBed.createComponent(MapaRotaComponent);
        component = fixture.componentInstance;
        fixture.componentRef.setInput('origem', origemRotaMock);
        fixture.componentRef.setInput('paradas', [paradaRotaMock]);
        fixture.componentRef.setInput('geometria', geometriaRotaMock);
        fixture.detectChanges();

        const pontos = (L.polyline as jasmine.Spy).calls.mostRecent().args[0] as L.LatLng[];
        expect(pontos.map(ponto => [ponto.lng, ponto.lat])).toEqual(geometriaRotaMock.coordinates);
        expect(L.marker).toHaveBeenCalledTimes(2);
        expect(mapa.fitBounds).toHaveBeenCalled();
        expect(linha.addTo).toHaveBeenCalledWith(camada);
        expect(marcador.bindPopup).toHaveBeenCalledTimes(2);
        expect(marcador.addTo).toHaveBeenCalledTimes(2);
    });

    it('usa um trajeto aproximado de ida e volta quando nao ha geometria', () => {
        fixture = TestBed.createComponent(MapaRotaComponent);
        component = fixture.componentInstance;
        fixture.componentRef.setInput('origem', origemRotaMock);
        fixture.componentRef.setInput('paradas', [paradaRotaMock]);
        fixture.detectChanges();

        const [pontos, opcoes] = (L.polyline as jasmine.Spy).calls.mostRecent().args;
        expect((pontos as L.LatLng[]).map(ponto => [ponto.lng, ponto.lat])).toEqual([
            [-47.93, -15.78],
            [-47.90, -15.80],
            [-47.93, -15.78]
        ]);
        expect(opcoes).toEqual(jasmine.objectContaining({ dashArray: '6 8' }));
        expect(mapa.fitBounds).toHaveBeenCalled();
    });

    it('define dashArray default quando input geometriaAproximada for true', () => {
        fixture = TestBed.createComponent(MapaRotaComponent);
        component = fixture.componentInstance;
        fixture.componentRef.setInput('origem', origemRotaMock);
        fixture.componentRef.setInput('paradas', [paradaRotaMock]);
        fixture.componentRef.setInput('geometria', geometriaRotaMock);
        fixture.componentRef.setInput('geometriaAproximada', true);
        fixture.detectChanges();

        const [pontos, opcoes] = (L.polyline as jasmine.Spy).calls.mostRecent().args;
        expect((pontos as L.LatLng[]).map(ponto => [ponto.lng, ponto.lat])).toEqual(geometriaRotaMock.coordinates);
        expect(opcoes).toEqual(jasmine.objectContaining({ dashArray: '6 8' }));
        expect(mapa.fitBounds).toHaveBeenCalled();
    });

    it('ignora coordenadas invalidas e nao tenta enquadrar pontos inexistentes', () => {
        origemRotaMock.longitude = Number.NaN;
        paradaRotaMock.longitude = Number.POSITIVE_INFINITY;

        fixture = TestBed.createComponent(MapaRotaComponent);
        component = fixture.componentInstance;
        fixture.componentRef.setInput('origem', origemRotaMock);
        fixture.componentRef.setInput('paradas', [paradaRotaMock]);
        fixture.detectChanges();

        expect(L.marker).not.toHaveBeenCalled();
        expect(L.polyline).not.toHaveBeenCalled();
        expect(mapa.setView).not.toHaveBeenCalled();
        expect(mapa.fitBounds).not.toHaveBeenCalled();
    });

    it('usa setView quando existe somente um ponto valido', () => {
        fixture = TestBed.createComponent(MapaRotaComponent);
        component = fixture.componentInstance;
        fixture.componentRef.setInput('origem', origemRotaMock);
        fixture.detectChanges();

        expect(mapa.setView).toHaveBeenCalledWith(
            jasmine.objectContaining({ lng: -47.93, lat: -15.78 }),
            15
        );
        expect(mapa.fitBounds).not.toHaveBeenCalled();
    });

    it('redesenha a camada quando os inputs mudam apos a inicializacao', () => {
        criarComponente();

        fixture.componentRef.setInput('paradas', [paradaRotaMock]);
        fixture.detectChanges();

        expect(camada.clearLayers.calls.count()).toEqual(2);
        expect(L.marker).toHaveBeenCalledTimes(1);
        expect(mapa.setView).toHaveBeenCalledWith(
            jasmine.objectContaining({ lng: -47.90, lat: -15.80 }),
            15
        );
    });

    it('remove o mapa ao destruir o componente', () => {
        criarComponente();

        fixture.destroy();

        expect(mapa.remove).toHaveBeenCalled();
    });
});
