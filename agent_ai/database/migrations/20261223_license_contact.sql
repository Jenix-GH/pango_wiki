ALTER TABLE dto_license_application
  ADD COLUMN contact_phone VARCHAR(50) NULL COMMENT '对接人联系电话',
  ADD COLUMN organization_website VARCHAR(500) NULL COMMENT '公司或学校官网';
