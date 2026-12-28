package example.orders;

import com.iam.verify.annotation.RequiresPermissions;
import com.iam.verify.feign.RemoteAuthService;
import com.iam.verify.utils.SecurityUtils;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cloud.openfeign.EnableFeignClients;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/**
 * 独立进程演示如何复用报表应用的权限，无需 IAM 数据库或 JWT 密钥。
 */
@SpringBootApplication(scanBasePackages = {"example.orders", "com.iam.verify"})
@EnableFeignClients(clients = RemoteAuthService.class)
@RestController
@RequiresPermissions("demo")
public class OrdersApplication {
    public static void main(String[] args) {
        SpringApplication.run(OrdersApplication.class, args);
    }

    @GetMapping("/orders")
    @RequiresPermissions("demo:report:read")
    public Map<String, Object> orders() {
        return Map.of("user", SecurityUtils.getUserName(), "orders", 647);
    }

    @GetMapping("/orders/export")
    @RequiresPermissions({"demo:report:read", "demo:report:export"})
    public String export() {
        return "quarter,orders\n2026-Q4,647\n";
    }
}
