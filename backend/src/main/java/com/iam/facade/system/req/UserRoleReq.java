package com.iam.facade.system.req;

import lombok.Data;

import java.util.List;

@Data
public class UserRoleReq {
    private Long userId;
    private List<Long> roleIds;
}
