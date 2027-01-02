/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `blacklist` (
  `id` varchar(64) NOT NULL,
  `position` int NOT NULL,
  `data` json NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_blacklist_position` (`position`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `companies` (
  `id` varchar(64) NOT NULL,
  `position` int NOT NULL,
  `data` json NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_companies_position` (`position`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `credit_submissions` (
  `id` varchar(64) NOT NULL,
  `position` int NOT NULL,
  `data` json NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_credit_submissions_position` (`position`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `deals` (
  `id` varchar(64) NOT NULL,
  `position` int NOT NULL,
  `data` json NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_deals_position` (`position`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `enterprise_requests` (
  `id` varchar(64) NOT NULL,
  `kind` varchar(20) NOT NULL,
  `enterprise_id` varchar(64) NOT NULL,
  `user_id` varchar(64) NOT NULL,
  `requested_by` varchar(64) NOT NULL,
  `status` varchar(20) NOT NULL DEFAULT 'pending',
  `note` text,
  `created_at` datetime(3) NOT NULL,
  `reviewed_at` datetime(3) DEFAULT NULL,
  `reviewed_by` varchar(64) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_enterprise_requests_enterprise` (`enterprise_id`,`status`),
  KEY `idx_enterprise_requests_user` (`user_id`,`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `enterprises` (
  `id` varchar(64) NOT NULL,
  `name` varchar(255) NOT NULL,
  `credit_code` varchar(32) NOT NULL,
  `city` varchar(64) DEFAULT NULL,
  `status` varchar(30) NOT NULL DEFAULT 'pending_review',
  `credit_grade` varchar(8) DEFAULT NULL,
  `credit_score` int DEFAULT NULL,
  `credit_payload` json DEFAULT NULL,
  `credit_checked_at` datetime(3) DEFAULT NULL,
  `created_by` varchar(64) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL,
  `updated_at` datetime(3) NOT NULL,
  `reviewed_at` datetime(3) DEFAULT NULL,
  `reviewed_by` varchar(64) DEFAULT NULL,
  `review_note` text,
  PRIMARY KEY (`id`),
  UNIQUE KEY `credit_code` (`credit_code`),
  KEY `idx_enterprises_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `jsq_contact_events` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `listing_id` bigint NOT NULL,
  `buyer_id` varchar(64) NOT NULL,
  `created_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_contact_listing` (`listing_id`),
  KEY `idx_contact_buyer` (`buyer_id`),
  CONSTRAINT `fk_contact_buyer` FOREIGN KEY (`buyer_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_contact_listing` FOREIGN KEY (`listing_id`) REFERENCES `jsq_listings` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `jsq_credit_events` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `seller_id` varchar(64) NOT NULL,
  `listing_id` bigint DEFAULT NULL,
  `type` varchar(40) NOT NULL DEFAULT 'violation',
  `points` int NOT NULL,
  `detail` text NOT NULL,
  `created_by` varchar(64) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_credit_events_seller` (`seller_id`,`created_at`),
  KEY `fk_credit_listing` (`listing_id`),
  KEY `fk_credit_creator` (`created_by`),
  CONSTRAINT `fk_credit_creator` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_credit_listing` FOREIGN KEY (`listing_id`) REFERENCES `jsq_listings` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_credit_seller` FOREIGN KEY (`seller_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `chk_credit_points` CHECK ((`points` > 0))
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `jsq_favorites` (
  `user_id` varchar(64) NOT NULL,
  `listing_id` bigint NOT NULL,
  `created_at` datetime(3) NOT NULL,
  PRIMARY KEY (`user_id`,`listing_id`),
  KEY `idx_favorites_listing` (`listing_id`),
  CONSTRAINT `fk_favorites_listing` FOREIGN KEY (`listing_id`) REFERENCES `jsq_listings` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_favorites_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `jsq_files` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `owner_user_id` varchar(64) NOT NULL,
  `original_name` varchar(255) NOT NULL,
  `stored_name` varchar(255) NOT NULL,
  `mime` varchar(100) NOT NULL DEFAULT 'image/jpeg',
  `size` bigint NOT NULL DEFAULT '0',
  `sha256` varchar(64) NOT NULL,
  `created_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `stored_name` (`stored_name`),
  KEY `idx_files_owner` (`owner_user_id`),
  CONSTRAINT `fk_files_owner` FOREIGN KEY (`owner_user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `jsq_inquiries` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `listing_id` bigint NOT NULL,
  `buyer_id` varchar(64) NOT NULL,
  `seller_id` varchar(64) NOT NULL,
  `kind` varchar(20) NOT NULL DEFAULT 'message',
  `message` text NOT NULL,
  `intent_quantity` double DEFAULT NULL,
  `intent_price` double DEFAULT NULL,
  `seller_reply` text NOT NULL,
  `status` varchar(20) NOT NULL DEFAULT 'open',
  `created_at` datetime(3) NOT NULL,
  `replied_at` datetime(3) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_inquiries_seller` (`seller_id`,`status`,`created_at`),
  KEY `idx_inquiries_buyer` (`buyer_id`,`created_at`),
  KEY `idx_inquiries_listing` (`listing_id`),
  CONSTRAINT `fk_inquiries_buyer` FOREIGN KEY (`buyer_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_inquiries_listing` FOREIGN KEY (`listing_id`) REFERENCES `jsq_listings` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_inquiries_seller` FOREIGN KEY (`seller_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `chk_inquiry_kind` CHECK ((`kind` in (_utf8mb4'message',_utf8mb4'intent'))),
  CONSTRAINT `chk_inquiry_status` CHECK ((`status` in (_utf8mb4'open',_utf8mb4'replied')))
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `jsq_listing_events` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `listing_id` bigint NOT NULL,
  `seller_id` varchar(64) NOT NULL,
  `type` varchar(40) NOT NULL,
  `detail` text NOT NULL,
  `old_price` double DEFAULT NULL,
  `new_price` double DEFAULT NULL,
  `created_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_listing_events_seller` (`seller_id`,`type`,`created_at`),
  KEY `idx_listing_events_listing` (`listing_id`),
  CONSTRAINT `fk_listing_events_listing` FOREIGN KEY (`listing_id`) REFERENCES `jsq_listings` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_listing_events_seller` FOREIGN KEY (`seller_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `jsq_listings` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `seller_id` varchar(64) NOT NULL,
  `zone` varchar(20) NOT NULL,
  `status` varchar(20) NOT NULL DEFAULT 'active',
  `category` varchar(64) NOT NULL,
  `spec` varchar(255) NOT NULL,
  `diameter` varchar(64) NOT NULL DEFAULT '',
  `length` varchar(64) NOT NULL DEFAULT '',
  `material_grade` varchar(64) NOT NULL DEFAULT '',
  `quantity` double NOT NULL,
  `unit` varchar(20) NOT NULL DEFAULT '吨',
  `price` double NOT NULL,
  `city` varchar(64) NOT NULL DEFAULT '',
  `location` varchar(255) NOT NULL DEFAULT '',
  `scene_tags` json NOT NULL,
  `storage_duration` varchar(50) NOT NULL DEFAULT '',
  `rust_level` varchar(50) NOT NULL DEFAULT '',
  `rust_description` text NOT NULL,
  `shape_description` text NOT NULL,
  `mixed_specs` tinyint NOT NULL DEFAULT '0',
  `is_new` tinyint NOT NULL DEFAULT '0',
  `has_warranty` tinyint NOT NULL DEFAULT '0',
  `has_id_mark` tinyint NOT NULL DEFAULT '0',
  `can_inspect` tinyint NOT NULL DEFAULT '0',
  `can_small_trial` tinyint NOT NULL DEFAULT '0',
  `price_reason` text NOT NULL,
  `negotiable` tinyint NOT NULL DEFAULT '1',
  `pickup_required` tinyint NOT NULL DEFAULT '0',
  `contact_phone` varchar(32) NOT NULL DEFAULT '',
  `contact_wechat` varchar(100) NOT NULL DEFAULT '',
  `description` text NOT NULL,
  `images` json NOT NULL,
  `price_ref_low` double DEFAULT NULL,
  `price_ref_high` double DEFAULT NULL,
  `price_ref_mid` double DEFAULT NULL,
  `price_deviation` double DEFAULT NULL,
  `price_check` varchar(20) DEFAULT NULL,
  `blocked_reason` text NOT NULL,
  `appeal_text` text NOT NULL,
  `appeal_result` text NOT NULL,
  `appeal_at` datetime(3) DEFAULT NULL,
  `appeal_reviewed_at` datetime(3) DEFAULT NULL,
  `appeal_reviewed_by` varchar(64) DEFAULT NULL,
  `views` int NOT NULL DEFAULT '0',
  `created_at` datetime(3) NOT NULL,
  `updated_at` datetime(3) DEFAULT NULL,
  `published_at` datetime(3) NOT NULL,
  `expires_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_listings_seller` (`seller_id`,`status`),
  KEY `idx_listings_status` (`status`,`expires_at`),
  KEY `idx_listings_category` (`category`,`city`,`status`),
  KEY `fk_listings_appeal_user` (`appeal_reviewed_by`),
  CONSTRAINT `fk_listings_appeal_user` FOREIGN KEY (`appeal_reviewed_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_listings_seller` FOREIGN KEY (`seller_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `chk_listing_price_check` CHECK (((`price_check` is null) or (`price_check` in (_utf8mb4'normal',_utf8mb4'low',_utf8mb4'abnormal')))),
  CONSTRAINT `chk_listing_status` CHECK ((`status` in (_utf8mb4'active',_utf8mb4'offline',_utf8mb4'blocked',_utf8mb4'appealing',_utf8mb4'expired'))),
  CONSTRAINT `chk_listing_zone` CHECK ((`zone` in (_utf8mb4'regular',_utf8mb4'urgent')))
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `jsq_otp_codes` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `phone` varchar(32) NOT NULL,
  `purpose` varchar(20) NOT NULL,
  `code_hash` varchar(255) NOT NULL,
  `expires_at` bigint NOT NULL,
  `used` tinyint NOT NULL DEFAULT '0',
  `attempts` int NOT NULL DEFAULT '0',
  `created_at` bigint NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_jsq_otp` (`phone`,`purpose`,`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `jsq_price_rules` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `category` varchar(64) NOT NULL,
  `market_low` double NOT NULL,
  `market_high` double NOT NULL,
  `explainable_ratio` double NOT NULL DEFAULT '0.65',
  `note` text NOT NULL,
  `updated_by` varchar(64) DEFAULT NULL,
  `updated_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `category` (`category`),
  KEY `fk_price_rules_user` (`updated_by`),
  CONSTRAINT `fk_price_rules_user` FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `chk_price_rules` CHECK (((`market_low` > 0) and (`market_high` > `market_low`) and (`explainable_ratio` > 0) and (`explainable_ratio` < 1)))
) ENGINE=InnoDB AUTO_INCREMENT=13 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `jsq_reports` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `listing_id` bigint NOT NULL,
  `reporter_id` varchar(64) NOT NULL,
  `kind` varchar(20) NOT NULL,
  `reason` text NOT NULL,
  `detail` text NOT NULL,
  `status` varchar(20) NOT NULL DEFAULT 'open',
  `resolution` text NOT NULL,
  `resolved_by` varchar(64) DEFAULT NULL,
  `resolved_at` datetime(3) DEFAULT NULL,
  `created_at` datetime(3) NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_reports_status` (`status`,`created_at`),
  KEY `idx_reports_listing` (`listing_id`),
  KEY `fk_reports_reporter` (`reporter_id`),
  KEY `fk_reports_resolver` (`resolved_by`),
  CONSTRAINT `fk_reports_listing` FOREIGN KEY (`listing_id`) REFERENCES `jsq_listings` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_reports_reporter` FOREIGN KEY (`reporter_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_reports_resolver` FOREIGN KEY (`resolved_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `chk_report_kind` CHECK ((`kind` in (_utf8mb4'report',_utf8mb4'doubt'))),
  CONSTRAINT `chk_report_status` CHECK ((`status` in (_utf8mb4'open',_utf8mb4'resolved',_utf8mb4'dismissed')))
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `jsq_sessions` (
  `token_hash` varchar(64) NOT NULL,
  `user_id` varchar(64) NOT NULL,
  `expires_at` bigint NOT NULL,
  `created_at` datetime(3) NOT NULL,
  `ip` varchar(64) DEFAULT NULL,
  `user_agent` text,
  PRIMARY KEY (`token_hash`),
  KEY `idx_jsq_sessions_user` (`user_id`),
  CONSTRAINT `fk_jsq_sessions_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `jsq_sso_tokens` (
  `jti` varchar(128) NOT NULL,
  `used_at` bigint NOT NULL,
  PRIMARY KEY (`jti`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `jsq_vip_requests` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `seller_id` varchar(64) NOT NULL,
  `note` text NOT NULL,
  `status` varchar(20) NOT NULL DEFAULT 'pending',
  `created_at` datetime(3) NOT NULL,
  `reviewed_by` varchar(64) DEFAULT NULL,
  `reviewed_at` datetime(3) DEFAULT NULL,
  `review_note` text NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_vip_status` (`status`,`created_at`),
  KEY `idx_vip_seller` (`seller_id`,`status`),
  KEY `fk_vip_reviewer` (`reviewed_by`),
  CONSTRAINT `fk_vip_reviewer` FOREIGN KEY (`reviewed_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_vip_seller` FOREIGN KEY (`seller_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `chk_vip_status` CHECK ((`status` in (_utf8mb4'pending',_utf8mb4'approved',_utf8mb4'rejected')))
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `meta` (
  `key` varchar(100) NOT NULL,
  `value` text NOT NULL,
  PRIMARY KEY (`key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `otp_codes` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `target` varchar(255) NOT NULL,
  `channel` varchar(20) NOT NULL,
  `account_type` varchar(20) NOT NULL,
  `purpose` varchar(30) NOT NULL,
  `code_hash` varchar(255) NOT NULL,
  `expires_at` bigint NOT NULL,
  `attempts` int NOT NULL DEFAULT '0',
  `created_at` bigint NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_otp_target` (`target`,`purpose`,`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `project_sms_dispatches` (
  `id` varchar(64) NOT NULL,
  `project_id` varchar(64) NOT NULL,
  `material_id` varchar(64) NOT NULL,
  `created_by` varchar(64) NOT NULL,
  `preference` varchar(20) NOT NULL,
  `remaining` double NOT NULL DEFAULT '0',
  `status` varchar(20) NOT NULL DEFAULT 'active',
  `current_round` int NOT NULL DEFAULT '0',
  `total_rounds` int NOT NULL,
  `next_round_at` bigint DEFAULT NULL,
  `created_at` datetime(3) NOT NULL,
  `updated_at` datetime(3) NOT NULL,
  `stop_reason` text,
  PRIMARY KEY (`id`),
  KEY `idx_sms_dispatches_target` (`project_id`,`material_id`,`created_at`),
  KEY `idx_sms_dispatches_due` (`status`,`next_round_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `project_sms_recipients` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `dispatch_id` varchar(64) NOT NULL,
  `round_number` int NOT NULL,
  `round_label` varchar(100) NOT NULL DEFAULT '',
  `supplier_id` varchar(64) NOT NULL,
  `offer_id` varchar(64) DEFAULT NULL,
  `owner_id` varchar(64) DEFAULT NULL,
  `phone` varchar(32) NOT NULL,
  `contact_name` varchar(100) NOT NULL DEFAULT '',
  `supplier_name` varchar(255) NOT NULL DEFAULT '',
  `spec` varchar(255) NOT NULL DEFAULT '',
  `quality_grade` varchar(8) NOT NULL DEFAULT '',
  `listing_type` varchar(20) NOT NULL DEFAULT 'normal',
  `price` double NOT NULL DEFAULT '0',
  `capacity` double NOT NULL DEFAULT '0',
  `distance` double NOT NULL DEFAULT '0',
  `full_capable` tinyint NOT NULL DEFAULT '0',
  `response_token` varchar(100) NOT NULL,
  `status` varchar(20) NOT NULL DEFAULT 'planned',
  `delivery_mode` varchar(20) NOT NULL DEFAULT '',
  `message` text NOT NULL,
  `error` text NOT NULL,
  `sent_at` datetime(3) DEFAULT NULL,
  `responded_at` datetime(3) DEFAULT NULL,
  `response_source` varchar(30) NOT NULL DEFAULT '',
  PRIMARY KEY (`id`),
  UNIQUE KEY `response_token` (`response_token`),
  KEY `idx_sms_recipients_dispatch` (`dispatch_id`,`round_number`),
  KEY `idx_sms_recipients_token` (`response_token`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `projects` (
  `id` varchar(64) NOT NULL,
  `position` int NOT NULL,
  `data` json NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_projects_position` (`position`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `quotes` (
  `id` varchar(64) NOT NULL,
  `position` int NOT NULL,
  `data` json NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_quotes_position` (`position`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `sessions` (
  `token_hash` varchar(64) NOT NULL,
  `user_id` varchar(64) DEFAULT NULL,
  `role` varchar(20) NOT NULL,
  `created_at` bigint NOT NULL,
  `expires_at` bigint NOT NULL,
  PRIMARY KEY (`token_hash`),
  KEY `idx_sessions_user` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `sso_tokens` (
  `jti` varchar(128) NOT NULL,
  `used_at` bigint NOT NULL,
  PRIMARY KEY (`jti`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `suppliers` (
  `id` varchar(64) NOT NULL,
  `position` int NOT NULL,
  `data` json NOT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_suppliers_position` (`position`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `users` (
  `id` varchar(64) NOT NULL,
  `role` varchar(20) NOT NULL,
  `company_name` varchar(255) NOT NULL,
  `city` varchar(64) NOT NULL,
  `contact` varchar(100) NOT NULL,
  `account` varchar(255) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `created_at` datetime(3) NOT NULL,
  `name` varchar(100) DEFAULT NULL,
  `phone` varchar(32) DEFAULT NULL,
  `email` varchar(255) DEFAULT NULL,
  `enterprise_id` varchar(64) DEFAULT NULL,
  `enterprise_role` varchar(20) DEFAULT NULL,
  `membership_status` varchar(20) NOT NULL DEFAULT 'active',
  `reviewed_at` datetime(3) DEFAULT NULL,
  `reviewed_by` varchar(64) DEFAULT NULL,
  `updated_at` datetime(3) DEFAULT NULL,
  `is_admin` tinyint NOT NULL DEFAULT '0',
  `is_super_admin` tinyint NOT NULL DEFAULT '0',
  `admin_request_status` varchar(20) NOT NULL DEFAULT '',
  `admin_requested_at` datetime(3) DEFAULT NULL,
  `admin_reviewed_at` datetime(3) DEFAULT NULL,
  `admin_reviewed_by` varchar(64) DEFAULT NULL,
  `project_type` varchar(20) NOT NULL DEFAULT 'relaxed',
  `vip_expires_at` datetime(3) DEFAULT NULL,
  `is_operator` tinyint NOT NULL DEFAULT '0',
  PRIMARY KEY (`id`),
  UNIQUE KEY `account` (`account`),
  KEY `idx_users_phone` (`phone`),
  KEY `idx_users_email` (`email`),
  KEY `idx_users_enterprise` (`enterprise_id`),
  KEY `idx_users_admin` (`is_admin`,`admin_request_status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

