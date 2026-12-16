package com.company.hr.analytics;

import com.company.hr.analytics.AnalyticsDtos.AnalyticsOverviewResponse;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/analytics")
public class AnalyticsController {
    private static final MediaType IMAGE_SVG = MediaType.valueOf("image/svg+xml");

    private final AnalyticsService service;

    public AnalyticsController(AnalyticsService service) {
        this.service = service;
    }

    @GetMapping("/overview")
    public AnalyticsOverviewResponse getOverview(
            @RequestParam(required = false) Integer year,
            @RequestParam(required = false) Integer month) {
        return service.getOverview(year, month);
    }

    @GetMapping("/charts/{chartKey}")
    public ResponseEntity<byte[]> getChart(
            @PathVariable String chartKey,
            @RequestParam(required = false) Integer year,
            @RequestParam(required = false) Integer month,
            @RequestParam(defaultValue = "png") String format) {
        byte[] rendered = service.renderChart(chartKey, year, month, format);
        MediaType contentType = "svg".equalsIgnoreCase(format) ? IMAGE_SVG : MediaType.IMAGE_PNG;
        return ResponseEntity.ok()
                .contentType(contentType)
                .cacheControl(CacheControl.noStore())
                .body(rendered);
    }
}
