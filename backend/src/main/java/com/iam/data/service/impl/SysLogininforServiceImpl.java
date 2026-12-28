package com.iam.data.service.impl;

import com.baomidou.mybatisplus.core.metadata.IPage;
import com.iam.api.domain.SysLogininfor;
import com.iam.data.mapper.SysLogininforMapper;
import com.iam.data.service.ISysLogininforService;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.Arrays;
import java.util.Date;
import java.util.List;

/**
 * 系统访问日志情况信息 服务层处理
 *
 * @author unfish
 */
@Service
public class SysLogininforServiceImpl implements ISysLogininforService {

    @Autowired
    private SysLogininforMapper logininforMapper;

    /**
     * 新增系统登录日志
     *
     * @param logininfor 访问日志对象
     */
    @Override
    public int insertLogininfor(SysLogininfor logininfor) {
        logininfor.setInfoId(null);
        logininfor.setAccessTime(new Date());
        return logininforMapper.insert(logininfor);
    }

    /**
     * 查询系统登录日志集合
     *
     * @param logininfor 访问日志对象
     * @return 登录记录集合
     */
    @Override
    public List<SysLogininfor> selectLogininforList(SysLogininfor logininfor) {
        return logininforMapper.selectList(logininforMapper.filters(logininfor));
    }

    @Override
    public IPage<SysLogininfor> selectLogininforPage(SysLogininfor logininfor, IPage<SysLogininfor> page) {
        return logininforMapper.selectPage(page, logininforMapper.filters(logininfor));
    }

    /**
     * 批量删除系统登录日志
     *
     * @param infoIds 需要删除的登录日志ID
     * @return 结果
     */
    @Override
    public int deleteLogininforByIds(Long[] infoIds) {
        return logininforMapper.deleteByIds(Arrays.asList(infoIds));
    }

    /**
     * 清空系统登录日志
     */
    @Override
    public void cleanLogininfor() {
        logininforMapper.cleanLogininfor();
    }
}
