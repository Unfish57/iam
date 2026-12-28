package com.iam.common.log.service;

import com.iam.api.domain.SysOperLog;
import com.iam.data.service.OperLogService;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

/**
 * 异步调用日志服务
 *
 * @author unfish
 */
@Service
public class AsyncLogService {

    @Autowired
    public OperLogService operLogService;

    /**
     * 保存系统日志记录
     */
    @Async
    public void saveSysLog(SysOperLog sysOperLog) throws Exception {
        operLogService.add(sysOperLog);
    }
}
