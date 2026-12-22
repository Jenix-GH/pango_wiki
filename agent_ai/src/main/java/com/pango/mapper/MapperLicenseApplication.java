package com.pango.mapper;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.pango.entity.DtoLicenseApplication;

public interface MapperLicenseApplication extends BaseMapper<DtoLicenseApplication> {
    @org.apache.ibatis.annotations.Insert("INSERT INTO dto_license_mac_lock(mac_address) VALUES(#{mac}) " +
            "ON DUPLICATE KEY UPDATE mac_address=mac_address")
    void lockMac(@org.apache.ibatis.annotations.Param("mac") String mac);
}
