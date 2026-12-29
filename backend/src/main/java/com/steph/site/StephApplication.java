package com.steph.site;

import com.steph.site.config.AppProperties;
import org.mybatis.spring.annotation.MapperScan;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.autoconfigure.security.servlet.UserDetailsServiceAutoConfiguration;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.cache.annotation.EnableCaching;

@SpringBootApplication(exclude = UserDetailsServiceAutoConfiguration.class)
@EnableCaching
@MapperScan("com.steph.site.mapper")
@EnableConfigurationProperties(AppProperties.class)
public class StephApplication {

    public static void main(String[] args) {
        SpringApplication.run(StephApplication.class, args);
    }
}
