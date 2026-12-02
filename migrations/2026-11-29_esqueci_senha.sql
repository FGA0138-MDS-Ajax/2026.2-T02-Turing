-- OpenRoute: migracao "Esqueci minha senha".
-- Execute UMA VEZ em bancos criados antes desta versao do database.sql.
-- Bancos novos ja recebem esta tabela pelo database.sql.

USE open_route;

CREATE TABLE IF NOT EXISTS redefinicoes_senha (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    usuario_id BIGINT UNSIGNED NOT NULL,
    token_hash CHAR(64) NOT NULL,
    ip_origem VARCHAR(45) NULL,
    expira_em DATETIME NOT NULL,
    usado_em DATETIME NULL,
    criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_redefinicoes_senha_token (token_hash),
    KEY ix_redefinicoes_senha_usuario (usuario_id),
    KEY ix_redefinicoes_senha_ip (ip_origem, criado_em),
    CONSTRAINT fk_redefinicoes_senha_usuarios
        FOREIGN KEY (usuario_id) REFERENCES usuarios (id)
        ON UPDATE CASCADE ON DELETE CASCADE
);
