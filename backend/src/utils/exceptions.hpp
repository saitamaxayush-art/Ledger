#pragma once

#include <stdexcept>
#include <string>

namespace ledger::utils {

/**
 * OOP Concept: Inheritance & Polymorphism
 * Base custom exception carrying the Ledger API error code, HTTP status,
 * plain-language message, and optional form field name.
 */
class AppException : public std::runtime_error {
public:
    AppException(std::string code, int httpStatus, std::string message, std::string field = "")
        : std::runtime_error(message),
          code_(std::move(code)),
          httpStatus_(httpStatus),
          field_(std::move(field)) {}

    virtual ~AppException() = default;

    const std::string& code() const noexcept { return code_; }
    int httpStatus() const noexcept { return httpStatus_; }
    const std::string& field() const noexcept { return field_; }

private:
    std::string code_;
    int httpStatus_;
    std::string field_;
};

/** OOP Concept: Inheritance — 400 Bad Request (VALIDATION). */
class ValidationException : public AppException {
public:
    explicit ValidationException(const std::string& message, const std::string& field = "")
        : AppException("VALIDATION", 400, message, field) {}
};

/** OOP Concept: Inheritance — 401 Unauthorized (UNAUTHORIZED). */
class UnauthorizedException : public AppException {
public:
    explicit UnauthorizedException(const std::string& message = "Your session has ended. Sign in again.")
        : AppException("UNAUTHORIZED", 401, message) {}
};

/** OOP Concept: Inheritance — 403 Forbidden (FORBIDDEN). */
class ForbiddenException : public AppException {
public:
    explicit ForbiddenException(const std::string& message = "You are not allowed to do this.")
        : AppException("FORBIDDEN", 403, message) {}
};

/** OOP Concept: Inheritance — 404 Not Found (NOT_FOUND). */
class NotFoundException : public AppException {
public:
    explicit NotFoundException(const std::string& message = "That record does not exist.")
        : AppException("NOT_FOUND", 404, message) {}
};

/** OOP Concept: Inheritance — 409 Conflict (SLOT_CLASH). */
class BookingConflictException : public AppException {
public:
    explicit BookingConflictException(const std::string& message, const std::string& field = "spaceId")
        : AppException("SLOT_CLASH", 409, message, field) {}
};

/** OOP Concept: Inheritance — 409 Conflict (ITEM_UNAVAILABLE). */
class ItemUnavailableException : public AppException {
public:
    explicit ItemUnavailableException(const std::string& message, const std::string& field = "items")
        : AppException("ITEM_UNAVAILABLE", 409, message, field) {}
};

/** OOP Concept: Inheritance — 409 Conflict (INVALID_STATE). */
class InvalidStateException : public AppException {
public:
    explicit InvalidStateException(const std::string& message)
        : AppException("INVALID_STATE", 409, message) {}
};

} // namespace ledger::utils
