#pragma once

#include <memory>
#include <optional>
#include <string>
#include <vector>

namespace ledger::models {

/**
 * OOP Concept: Abstraction & Generic Templates
 * Pure virtual repository interface defining CRUD operations for any domain entity T.
 */
template <typename T>
class IRepository {
public:
    virtual ~IRepository() = default;

    virtual std::vector<T> findAll() const = 0;
    virtual std::optional<T> findById(const std::string& id) const = 0;
    virtual void save(const T& entity) = 0;
    virtual bool remove(const std::string& id) = 0;
    virtual void replaceAll(const std::vector<T>& items) = 0;
};

} // namespace ledger::models
