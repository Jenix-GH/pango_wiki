package com.pango.service;

import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.baomidou.mybatisplus.extension.service.impl.ServiceImpl;
import com.pango.entity.DtoLicenseApplication;
import com.pango.exception.MyException;
import com.pango.mapper.MapperLicenseApplication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Calendar;
import java.util.Date;

@Service
@Transactional
public class ServiceLicenseApplication extends ServiceImpl<MapperLicenseApplication, DtoLicenseApplication> {
    public DtoLicenseApplication editable(long owner, long id, boolean lock) {
        DtoLicenseApplication row = lambdaQuery()
                .eq(DtoLicenseApplication::getId, id)
                .eq(DtoLicenseApplication::getUserinfoId, owner)
                .eq(DtoLicenseApplication::getOwnerVerified, true)
                .in(DtoLicenseApplication::getStatus, 0, 3)
                .last(lock, "FOR UPDATE").one();
        if (row == null) throw new MyException("申请不可修改，请刷新申请列表");
        return row;
    }

    public void withdraw(long owner, long id) {
        boolean changed = lambdaUpdate().eq(DtoLicenseApplication::getId, id)
                .eq(DtoLicenseApplication::getUserinfoId, owner)
                .eq(DtoLicenseApplication::getOwnerVerified, true)
                .eq(DtoLicenseApplication::getStatus, 0)
                .set(DtoLicenseApplication::getStatus, 4)
                .set(DtoLicenseApplication::getUptime, new Date()).update();
        if (!changed) throw new MyException("仅可撤回待处理申请，请刷新申请列表");
    }

    public DtoLicenseApplication submit(DtoLicenseApplication application, Long editId) {
        // The lock is held until commit, including for a previously unseen MAC.
        baseMapper.lockMac(application.getMacAddress());
        if (editId != null && editable(application.getUserinfoId(), editId, true).getStatus() != 0) {
            throw new MyException("仅可修改待处理申请");
        }
        Date now = new Date();
        Calendar cutoff = Calendar.getInstance();
        cutoff.add(Calendar.YEAR, -3);
        DtoLicenseApplication conflict = lambdaQuery()
                .eq(DtoLicenseApplication::getMacAddress, application.getMacAddress())
                .ne(editId != null, DtoLicenseApplication::getId, editId)
                .and(q -> q.in(DtoLicenseApplication::getStatus, 0, 1)
                        .or(r -> r.eq(DtoLicenseApplication::getStatus, 2)
                                .ge(DtoLicenseApplication::getUptime, cutoff.getTime())))
                .last("LIMIT 1 FOR UPDATE").one();
        if (conflict != null) {
            throw new MyException(conflict.getStatus() == 2
                    ? "该MAC地址在最近三年内已有通过的申请，不能重复提交"
                    : "该MAC地址已有待处理或处理中的申请，不能重复提交");
        }
        application.setId(editId).setStatus(0).setUptime(now);
        if (editId == null) {
            save(application.setDotime(now));
        } else {
            // Preserve the original submission time and explicitly clear optional fields.
            application.setDotime(null);
            update(application, new LambdaUpdateWrapper<DtoLicenseApplication>()
                    .eq(DtoLicenseApplication::getId, editId)
                    .eq(DtoLicenseApplication::getStatus, 0)
                    .set(application.getMaxUsers() == null, DtoLicenseApplication::getMaxUsers, null)
                    .set(application.getContactPerson() == null, DtoLicenseApplication::getContactPerson, null));
        }
        return new DtoLicenseApplication().setId(application.getId()).setStatus(0);
    }
}
