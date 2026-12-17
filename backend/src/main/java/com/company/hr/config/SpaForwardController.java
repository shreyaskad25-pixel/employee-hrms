package com.company.hr.config;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
public class SpaForwardController {

    @GetMapping({
        "/dashboard",
        "/departments",
        "/employees",
        "/leave-types",
        "/leave-requests",
        "/attendance",
        "/analytics"
    })
    public String forwardAngularRoutes() {
        return "forward:/index.html";
    }
}
