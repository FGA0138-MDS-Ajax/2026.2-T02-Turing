
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NavbarComponent } from './navbar.component';
import { provideRouter } from '@angular/router';
import { DOCUMENT } from '@angular/common';

describe('NavbarComponent', () => {
    let component: NavbarComponent;
    let fixture: ComponentFixture<NavbarComponent>;

    let mockDocument: Document;
    let localStorage: Storage;
    let documentElement: HTMLElement;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
        imports: [NavbarComponent],
        providers: [
            provideRouter([])
        ]
        }).overrideComponent(NavbarComponent, {
            set: { template: '' }
        }).compileComponents();
        
        mockDocument = TestBed.inject(DOCUMENT);
        localStorage = mockDocument.defaultView!.localStorage;
        documentElement = mockDocument.documentElement;
    });

    afterEach(() => {
        mockDocument.defaultView?.localStorage.clear();
        mockDocument.documentElement.removeAttribute('data-openroute-tema');
        mockDocument.documentElement.style.removeProperty('font-size');
    });

    describe('FluxoOnInit', () => {
        it('deve criar o componente Navbar', () => {
            fixture = TestBed.createComponent(NavbarComponent);
            component = fixture.componentInstance;
            fixture.detectChanges();
    
            expect(component).toBeTruthy();
        });
    
        it('deve ler as preferencias e aplica-las ao iniciar o componente', () => {
            spyOn(localStorage, 'getItem').and.callThrough();
            localStorage.setItem('openroute-tema', 'escuro');
            localStorage.setItem('openroute-fonte', '110');
            
            fixture = TestBed.createComponent(NavbarComponent);
            component = fixture.componentInstance;
            fixture.detectChanges();
    
            expect(localStorage.getItem).toHaveBeenCalledWith('openroute-tema');
            expect(localStorage.getItem).toHaveBeenCalledWith('openroute-fonte');
            expect(component.temaEscuro).toBeTrue();
            expect(component.tamanhoFonte).toEqual(110);
            expect(documentElement.getAttribute('data-openroute-tema')).toBe('escuro');
            expect(documentElement.style.fontSize).toBe('110%');
        });

        it('deve usar valores default caso não conseguir acessar o localStorage', () => {    
            spyOn(localStorage, 'getItem').and.throwError('Erro');

            fixture = TestBed.createComponent(NavbarComponent);
            component = fixture.componentInstance;
            
            expect(() => fixture.detectChanges()).not.toThrow();
            expect(localStorage.getItem).toHaveBeenCalledWith('openroute-tema');
            expect(localStorage.getItem).toHaveBeenCalledWith('openroute-fonte');
            expect(component.temaEscuro).toBeFalse();
            expect(component.tamanhoFonte).toEqual(100);
            expect(documentElement.getAttribute('data-openroute-tema')).toBe('claro');
            expect(documentElement.style.fontSize).toBe('100%');
        });
    })


    describe('FluxoAposOnInit', () => {
        beforeEach(async () => {
            localStorage.setItem('openroute-tema', 'escuro');
            localStorage.setItem('openroute-fonte', '110');
            fixture = TestBed.createComponent(NavbarComponent);
            component = fixture.componentInstance;
            fixture.detectChanges();
        })

        it('deve alterar o tema entre escuro e claro', () => {
            spyOn(localStorage, 'setItem').and.callThrough();
            spyOn(documentElement, 'setAttribute').and.callThrough();

            component.alternarTema();

            expect(component.temaEscuro).toBeFalse();
            expect(documentElement.setAttribute).toHaveBeenCalledWith(
                'data-openroute-tema',
                'claro'
            );
            expect(localStorage.setItem).toHaveBeenCalledWith(
                'openroute-tema',
                'claro'
            );

            component.alternarTema();

            expect(component.temaEscuro).toBeTrue();
            expect(documentElement.setAttribute).toHaveBeenCalledWith(
                'data-openroute-tema',
                'escuro'
            );
            expect(localStorage.setItem).toHaveBeenCalledWith(
                'openroute-tema',
                'escuro'
            );
        });

        it('deve diminuir fonte', () => {
            spyOn(localStorage, 'setItem').and.callThrough();

            component.diminuirFonte();
            
            expect(component.tamanhoFonte).toEqual(100);
            expect(localStorage.setItem).toHaveBeenCalledWith(
                'openroute-fonte',
                '100'
            );
        })

        it('nao deve diminuir fonte abaixo de 90', () => {
            localStorage.setItem('openroute-fonte', '90');
            component.tamanhoFonte = 90;

            spyOn(localStorage, 'setItem').and.callThrough();
            
            component.diminuirFonte();
            
            expect(component.tamanhoFonte).toEqual(90);
            expect(localStorage.setItem).toHaveBeenCalledWith(
                'openroute-fonte',
                '90'
            );
        })

        it('deve aumentar fonte', () => {
            spyOn(localStorage, 'setItem').and.callThrough();

            component.aumentarFonte();
            
            expect(component.tamanhoFonte).toEqual(120);
            expect(localStorage.setItem).toHaveBeenCalledWith(
                'openroute-fonte',
                '120'
            );
        })

        it('nao deve aumentar fonte acima de 130', () => {
            localStorage.setItem('openroute-fonte', '130');
            component.tamanhoFonte = 130;

            spyOn(localStorage, 'setItem').and.callThrough();
            
            component.aumentarFonte();
            
            expect(component.tamanhoFonte).toEqual(130);
            expect(localStorage.setItem).toHaveBeenCalledWith(
                'openroute-fonte',
                '130'
            );
        })

        it('deve restaurar fonte para 100', () => {
            spyOn(localStorage, 'setItem').and.callThrough();

            component.restaurarFonte();
            
            expect(component.tamanhoFonte).toEqual(100);
            expect(localStorage.setItem).toHaveBeenCalledWith(
                'openroute-fonte',
                '100'
            );
        })
    })
})