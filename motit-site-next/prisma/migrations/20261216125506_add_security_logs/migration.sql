-- CreateTable
CREATE TABLE `security_logs` (
    `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    `uuid` CHAR(36) NOT NULL DEFAULT (uuid()),
    `actor_uuid` CHAR(36) NULL,
    `subject_uuid` CHAR(36) NULL,
    `event` VARCHAR(60) NOT NULL,
    `status` VARCHAR(20) NOT NULL,
    `severity` VARCHAR(20) NOT NULL DEFAULT 'info',
    `ip_address` VARCHAR(45) NULL,
    `user_agent` TEXT NULL,
    `request_id` VARCHAR(64) NULL,
    `meta` JSON NULL,
    `created_at` TIMESTAMP(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `idx_security_logs_uuid`(`uuid`),
    INDEX `idx_security_logs_created`(`created_at`),
    INDEX `idx_security_logs_actor`(`actor_uuid`, `created_at`),
    INDEX `idx_security_logs_subject`(`subject_uuid`, `created_at`),
    INDEX `idx_security_logs_event`(`event`, `created_at`),
    INDEX `idx_security_logs_status`(`status`, `created_at`),
    INDEX `idx_security_logs_ip`(`ip_address`, `created_at`),
    INDEX `idx_security_logs_request`(`request_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `security_logs` ADD CONSTRAINT `security_logs_actor_uuid_fkey` FOREIGN KEY (`actor_uuid`) REFERENCES `users`(`uuid`) ON DELETE SET NULL ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `security_logs` ADD CONSTRAINT `security_logs_subject_uuid_fkey` FOREIGN KEY (`subject_uuid`) REFERENCES `users`(`uuid`) ON DELETE SET NULL ON UPDATE NO ACTION;
