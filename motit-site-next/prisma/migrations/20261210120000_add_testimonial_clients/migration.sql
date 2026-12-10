-- CreateTable
CREATE TABLE `testimonial_clients` (
    `id` INTEGER UNSIGNED NOT NULL AUTO_INCREMENT,
    `testimonial_key` VARCHAR(64) NOT NULL,
    `client_user_uuid` CHAR(36) NOT NULL,
    `created_at` DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
    `updated_at` DATETIME(6) NOT NULL,

    UNIQUE INDEX `idx_testimonial_clients_key`(`testimonial_key`),
    INDEX `idx_testimonial_clients_user`(`client_user_uuid`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `testimonial_clients` ADD CONSTRAINT `fk_testimonial_clients_user` FOREIGN KEY (`client_user_uuid`) REFERENCES `users`(`uuid`) ON DELETE CASCADE ON UPDATE NO ACTION;
