package org.helpdesk.discovery_servic;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cloud.netflix.eureka.server.EnableEurekaServer;

@SpringBootApplication
@EnableEurekaServer

public class DiscoveryServicApplication {

    public static void main(String[] args) {
        SpringApplication.run(DiscoveryServicApplication.class, args);
    }

}
