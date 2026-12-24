-- agent_db complete schema initialization
-- Execute this script only against a new, empty MySQL database.

SET NAMES utf8mb4;

CREATE TABLE `dto_analytics_event` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT COMMENT '事件ID',
  `event_name` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '事件名称',
  `page_path` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '' COMMENT '页面路径',
  `client_type` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'WEB/MINIPROGRAM',
  `visitor_id` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '去重访客标识',
  `userinfo_id` bigint NOT NULL COMMENT '关联用户或访客ID',
  `session_id` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '问答会话ID',
  `document_id` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '文档ID',
  `ip_address` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '访问IP',
  `user_agent` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '客户端User-Agent',
  `event_time` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '事件时间',
  PRIMARY KEY (`id`),
  KEY `idx_analytics_event_time` (`event_name`,`event_time`),
  KEY `idx_analytics_visitor_time` (`visitor_id`,`event_time`),
  KEY `idx_analytics_client_time` (`client_type`,`event_time`),
  KEY `idx_analytics_document_time` (`document_id`,`event_time`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='访问及业务事件明细';

CREATE TABLE `dto_answer` (
  `id` int NOT NULL AUTO_INCREMENT,
  `userinfo_id` int DEFAULT '0' COMMENT '用户ID',
  `question_id` int DEFAULT '0' COMMENT '问题',
  `think` varchar(5000) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '思考',
  `content` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci COMMENT '正文',
  `question_end` datetime DEFAULT NULL COMMENT '提问时间',
  `dotime` datetime DEFAULT CURRENT_TIMESTAMP COMMENT '回答时间',
  `uptime` datetime DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
  `flag_evaluate` int DEFAULT '0',
  `answer_time` varchar(25) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `reference` text COLLATE utf8mb4_unicode_ci,
  `answer_media` longtext COLLATE utf8mb4_unicode_ci COMMENT '回答关联图片，JSON数组',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `dto_company` (
  `id` int NOT NULL AUTO_INCREMENT,
  `title` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '标题',
  `phone` varchar(25) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '电话',
  `fax` varchar(25) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '传真',
  `code` varchar(25) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '邮编',
  `mail` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '邮箱',
  `address` varchar(1000) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '地址',
  `dotime` datetime DEFAULT CURRENT_TIMESTAMP,
  `uptime` datetime DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `dto_feedback` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT COMMENT '反馈ID',
  `userinfo_id` bigint DEFAULT NULL COMMENT '用户ID，访客反馈可为空',
  `session_id` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '客户端会话ID',
  `platform` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '来源：web/miniprogram',
  `feedback_type` varchar(30) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '反馈类型',
  `detail` text COLLATE utf8mb4_unicode_ci COMMENT '用户补充说明',
  `question_content` text COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '用户问题快照',
  `answer_content` longtext COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'AI回答快照',
  `feedback_images` longtext COLLATE utf8mb4_unicode_ci COMMENT '反馈图片，JSON数组，最多1张且单张不超过15MB',
  `contact_name` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '联系人姓名',
  `company_name` varchar(200) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '公司名称',
  `email` varchar(200) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '电子邮箱',
  `phone` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '联系电话',
  `status` tinyint NOT NULL DEFAULT '0' COMMENT '处理状态：0待处理，1处理中，2已处理，3已关闭',
  `processing_progress` text COLLATE utf8mb4_unicode_ci COMMENT '管理员填写的处理进展',
  `dotime` datetime NOT NULL COMMENT '创建时间',
  `uptime` datetime NOT NULL COMMENT '更新时间',
  PRIMARY KEY (`id`),
  KEY `idx_feedback_status_dotime` (`status`,`dotime`),
  KEY `idx_feedback_userinfo_id` (`userinfo_id`),
  KEY `idx_feedback_session_id` (`session_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='AI回答问题反馈';

-- Serialize submissions for a MAC even when no application exists yet.
CREATE TABLE dto_license_mac_lock (
  mac_address CHAR(17) CHARACTER SET ascii PRIMARY KEY
) ENGINE=InnoDB;

CREATE TABLE `dto_license_application` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT COMMENT '申请ID',
  `userinfo_id` bigint DEFAULT NULL COMMENT '关联用户ID，访客申请可为空',
  `official_submitted` TINYINT(1) NULL DEFAULT NULL COMMENT '官网已提交，NULL=未记录',
  `owner_verified` TINYINT(1) NOT NULL DEFAULT 0 COMMENT '服务端验证申请归属',
  `operating_system` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '操作系统：Windows/Linux',
  `software_version` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '软件版本号',
  `license_type` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '授权类型：STANDALONE/SERVER',
  `duration_years` tinyint unsigned NOT NULL COMMENT '使用时长：1/2/3年',
  `mac_address` char(17) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '以-分隔的MAC地址',
  `applicant_name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '申请人',
  `company_name` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '公司名称',
  `email` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '电子邮箱',
  email_type VARCHAR(30) NULL,
  contact_person VARCHAR(100) NULL COMMENT '原厂对接人或渠道商',
  max_users INT NULL,
  contact_phone VARCHAR(50) NULL COMMENT '对接人联系电话',
  organization_website VARCHAR(500) NULL COMMENT '公司或学校官网',
  `phone` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '联系电话',
  `address` varchar(500) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '地址',
  `status` tinyint NOT NULL DEFAULT '0' COMMENT '状态：0待处理，1处理中，2已处理，3已拒绝，4已撤回',
  `dotime` datetime NOT NULL COMMENT '创建时间',
  `uptime` datetime NOT NULL COMMENT '更新时间',
  PRIMARY KEY (`id`),
  KEY `idx_license_status_dotime` (`status`,`dotime`),
  KEY `idx_license_userinfo_id` (`userinfo_id`),
  KEY `idx_license_owner` (`userinfo_id`,`owner_verified`,`dotime`,`id`),
  KEY `idx_license_mac_address` (`mac_address`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='License申请记录';

CREATE TABLE `dto_question` (
  `id` int NOT NULL AUTO_INCREMENT,
  `userinfo_id` int DEFAULT NULL,
  `question` varchar(5000) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `question_type` varchar(25) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `session_id` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '客户端会话ID',
  `do_date` varchar(25) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `dotime` datetime DEFAULT CURRENT_TIMESTAMP,
  `uptime` datetime DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
  `flag_del` int DEFAULT '0',
  `flag_hidden` tinyint(1) NOT NULL DEFAULT '0' COMMENT '历史记录隐藏标志：0显示，1隐藏',
  `internet_enable` int DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_question_user_session` (`userinfo_id`,`session_id`),
  KEY `idx_question_user_hidden_date` (`userinfo_id`,`flag_del`,`flag_hidden`,`do_date`,`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `dto_set` (
  `id` int NOT NULL AUTO_INCREMENT,
  `userinfo_id` int DEFAULT '0' COMMENT '用户信息ID',
  `data_use_flag` int DEFAULT '1' COMMENT '数据收集使用标识',
  `service_protocol` varchar(5000) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '服务协议',
  `about` varchar(5000) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '关于公司介绍',
  `dotime` datetime DEFAULT CURRENT_TIMESTAMP,
  `uptime` datetime DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `dto_userinfo` (
  `id` int NOT NULL AUTO_INCREMENT,
  `wx_code` varchar(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL COMMENT '微信号',
  `nick_name` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '昵称',
  `phone_number` varchar(25) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '手机号',
  `password_hash` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'BCrypt password hash',
  `mail_address` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '邮箱地址',
  `company_name` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '公司名',
  `job_name` varchar(25) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT '职位',
  `user_type` varchar(16) NOT NULL DEFAULT 'USER' COMMENT 'USER/GUEST',
  `quota_used` int unsigned NOT NULL DEFAULT '0' COMMENT '访客已使用提问次数',
  `dotime` datetime DEFAULT CURRENT_TIMESTAMP COMMENT '增加时间',
  `uptime` datetime DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_userinfo_phone_number` (`phone_number`),
  KEY `idx_userinfo_type_quota` (`user_type`,`quota_used`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
