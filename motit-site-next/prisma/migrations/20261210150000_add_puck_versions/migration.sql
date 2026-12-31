-- CreateTable
CREATE TABLE `PuckVersion` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `puck_key` VARCHAR(50) NOT NULL,
    `data` JSON NOT NULL,
    `created_by_id` INTEGER UNSIGNED NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    INDEX `idx_puck_versions_key_created`(`puck_key`, `created_at`),
    INDEX `idx_puck_versions_author`(`created_by_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `PuckVersion` ADD CONSTRAINT `fk_puck_versions_author` FOREIGN KEY (`created_by_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE NO ACTION;
