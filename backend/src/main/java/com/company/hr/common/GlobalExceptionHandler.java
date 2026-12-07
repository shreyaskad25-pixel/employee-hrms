package com.company.hr.common;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.ServletWebRequest;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

@RestControllerAdvice
public class GlobalExceptionHandler extends ResponseEntityExceptionHandler {
    private static final Logger LOGGER = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @ExceptionHandler(ApiException.class)
    public ResponseEntity<ErrorResponse> handleApiException(ApiException exception, WebRequest request) {
        HttpStatus status = exception.getStatus();
        return ResponseEntity.status(status)
                .body(error(status, exception.getMessage(), request, exception.getFieldErrors()));
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<ErrorResponse> handleDataIntegrityViolation(WebRequest request) {
        return ResponseEntity.status(HttpStatus.CONFLICT)
                .body(error(HttpStatus.CONFLICT, "The change conflicts with existing records.", request, Map.of()));
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ErrorResponse> handleUnexpectedException(Exception exception, WebRequest request) {
        LOGGER.error("Unexpected error handling {}", path(request), exception);
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(error(HttpStatus.INTERNAL_SERVER_ERROR, "An unexpected error occurred.", request, Map.of()));
    }

    @Override
    protected ResponseEntity<Object> handleExceptionInternal(
            Exception exception, Object body, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        Map<String, String> fieldErrors = new LinkedHashMap<>();
        String message = switch (exception) {
            case MethodArgumentNotValidException invalid -> {
                invalid.getBindingResult().getFieldErrors()
                        .forEach(field -> fieldErrors.putIfAbsent(field.getField(), field.getDefaultMessage()));
                yield "Validation failed.";
            }
            case MethodArgumentTypeMismatchException mismatch -> {
                String field = mismatch.getName();
                fieldErrors.put(field, "Invalid value.");
                yield "Invalid value for '" + field + "'.";
            }
            case MissingServletRequestParameterException missing -> {
                String field = missing.getParameterName();
                fieldErrors.put(field, "Required parameter.");
                yield "Missing required parameter '" + field + "'.";
            }
            case HttpMessageNotReadableException ignored -> "Invalid request body.";
            default -> reasonPhrase(status);
        };
        return super.handleExceptionInternal(exception, error(status, message, request, fieldErrors),
                headers, status, request);
    }

    private static ErrorResponse error(
            HttpStatusCode status, String message, WebRequest request, Map<String, String> fieldErrors) {
        return new ErrorResponse(Instant.now(), status.value(), reasonPhrase(status), message, path(request), fieldErrors);
    }

    private static String reasonPhrase(HttpStatusCode status) {
        HttpStatus knownStatus = HttpStatus.resolve(status.value());
        return knownStatus == null ? "HTTP " + status.value() : knownStatus.getReasonPhrase();
    }

    private static String path(WebRequest request) {
        return ((ServletWebRequest) request).getRequest().getRequestURI();
    }

    public record ErrorResponse(
            Instant timestamp, int status, String error, String message, String path, Map<String, String> fieldErrors) {
    }
}
