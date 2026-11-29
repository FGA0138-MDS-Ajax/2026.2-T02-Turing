-- OpenRoute: migracao C08.1 (Seguranca e LGPD).
-- Execute UMA VEZ em bancos criados antes desta versao do database.sql.
-- Bancos novos ja recebem estas colunas pelo database.sql.

USE open_route;

ALTER TABLE usuarios
    ADD COLUMN privacidade_aceita_em DATETIME NULL AFTER ultimo_acesso_em,
    ADD COLUMN privacidade_versao VARCHAR(20) NULL AFTER privacidade_aceita_em,
    ADD COLUMN anonimizado_em DATETIME NULL AFTER privacidade_versao;
