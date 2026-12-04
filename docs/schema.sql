CREATE TABLE IF NOT EXISTS `__EFMigrationsHistory` (
    `MigrationId` varchar(150) CHARACTER SET utf8mb4 NOT NULL,
    `ProductVersion` varchar(32) CHARACTER SET utf8mb4 NOT NULL,
    CONSTRAINT `PK___EFMigrationsHistory` PRIMARY KEY (`MigrationId`)
) CHARACTER SET=utf8mb4;

START TRANSACTION;
ALTER DATABASE CHARACTER SET utf8mb4;

CREATE TABLE `Pedidos` (
    `Id` int NOT NULL AUTO_INCREMENT,
    `CriadoEmUtc` datetime(6) NOT NULL,
    `Status` int NOT NULL,
    `Total` decimal(10,2) NOT NULL,
    CONSTRAINT `PK_Pedidos` PRIMARY KEY (`Id`)
) CHARACTER SET=utf8mb4;

CREATE TABLE `Produtos` (
    `Id` int NOT NULL AUTO_INCREMENT,
    `Nome` varchar(80) CHARACTER SET utf8mb4 NOT NULL,
    `Descricao` varchar(240) CHARACTER SET utf8mb4 NOT NULL,
    `Categoria` int NOT NULL,
    `Preco` decimal(10,2) NOT NULL,
    `Ativo` tinyint(1) NOT NULL,
    `Excluido` tinyint(1) NOT NULL,
    CONSTRAINT `PK_Produtos` PRIMARY KEY (`Id`)
) CHARACTER SET=utf8mb4;

CREATE TABLE `ItensPedido` (
    `Id` int NOT NULL AUTO_INCREMENT,
    `PedidoId` int NOT NULL,
    `ProdutoId` int NOT NULL,
    `NomeProduto` varchar(80) CHARACTER SET utf8mb4 NOT NULL,
    `Quantidade` int NOT NULL,
    `PrecoUnitario` decimal(10,2) NOT NULL,
    CONSTRAINT `PK_ItensPedido` PRIMARY KEY (`Id`),
    CONSTRAINT `FK_ItensPedido_Pedidos_PedidoId` FOREIGN KEY (`PedidoId`) REFERENCES `Pedidos` (`Id`) ON DELETE CASCADE,
    CONSTRAINT `FK_ItensPedido_Produtos_ProdutoId` FOREIGN KEY (`ProdutoId`) REFERENCES `Produtos` (`Id`) ON DELETE RESTRICT
) CHARACTER SET=utf8mb4;

INSERT INTO `Produtos` (`Id`, `Ativo`, `Categoria`, `Descricao`, `Excluido`, `Nome`, `Preco`)
VALUES (1, TRUE, 1, 'Carne grelhada, cheddar e molho da casa no pão brioche.', FALSE, 'Smash da Casa', 24.9),
(2, TRUE, 1, 'Filé empanado, alface fresca e maionese temperada.', FALSE, 'Frango Crocante', 22.0),
(3, TRUE, 1, 'Muçarela, tomate e manjericão no pão artesanal.', FALSE, 'Sanduíche Caprese', 18.5),
(4, TRUE, 2, 'Limão espremido na hora. Copo de 400 ml.', FALSE, 'Limonada da Casa', 8.5),
(5, TRUE, 2, 'Refrigerante gelado. Lata de 350 ml.', FALSE, 'Guaraná', 6.0),
(6, TRUE, 2, 'Chá gelado de pêssego. Copo de 400 ml.', FALSE, 'Chá de Pêssego', 9.0);

CREATE UNIQUE INDEX `IX_ItensPedido_PedidoId_ProdutoId` ON `ItensPedido` (`PedidoId`, `ProdutoId`);

CREATE INDEX `IX_ItensPedido_ProdutoId` ON `ItensPedido` (`ProdutoId`);

INSERT INTO `__EFMigrationsHistory` (`MigrationId`, `ProductVersion`)
VALUES ('20261203231021_Inicial', '9.0.0');

ALTER TABLE `Pedidos` ADD `ClienteId` int NULL;

CREATE TABLE `Clientes` (
    `Id` int NOT NULL AUTO_INCREMENT,
    `Nome` varchar(80) CHARACTER SET utf8mb4 NOT NULL,
    `Email` varchar(254) CHARACTER SET utf8mb4 NOT NULL,
    `EmailNormalizado` varchar(254) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
    `SenhaHash` varchar(255) CHARACTER SET utf8mb4 NOT NULL,
    CONSTRAINT `PK_Clientes` PRIMARY KEY (`Id`)
) CHARACTER SET=utf8mb4;

CREATE INDEX `IX_Pedidos_ClienteId_Id` ON `Pedidos` (`ClienteId`, `Id`);

CREATE UNIQUE INDEX `IX_Clientes_EmailNormalizado` ON `Clientes` (`EmailNormalizado`);

ALTER TABLE `Pedidos` ADD CONSTRAINT `FK_Pedidos_Clientes_ClienteId` FOREIGN KEY (`ClienteId`) REFERENCES `Clientes` (`Id`) ON DELETE SET NULL;

INSERT INTO `__EFMigrationsHistory` (`MigrationId`, `ProductVersion`)
VALUES ('20261203235409_PerfisDeClientes', '9.0.0');

COMMIT;

