-- Serialize submissions for a MAC even when no application exists yet.
CREATE TABLE dto_license_mac_lock (
  mac_address CHAR(17) CHARACTER SET ascii PRIMARY KEY
) ENGINE=InnoDB;
