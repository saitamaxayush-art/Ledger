#pragma once

#include "../utils/exceptions.hpp"
#include <nlohmann/json.hpp>
#include <string>

namespace ledger::models {

/**
 * OOP Concept: Encapsulation & Operator Overloading
 * Represents borrowable equipment (mics, projectors, chairs, etc.) with validation.
 */
class Item {
public:
    Item() = default;
    Item(std::string id, std::string name, int totalQuantity) : id_(std::move(id)) {
        setName(std::move(name));
        setTotalQuantity(totalQuantity);
    }

    const std::string& id() const noexcept { return id_; }
    const std::string& name() const noexcept { return name_; }
    int totalQuantity() const noexcept { return totalQuantity_; }

    void setName(std::string name) {
        if (name.empty()) throw utils::ValidationException("Give the item a name.", "name");
        name_ = std::move(name);
    }
    void setTotalQuantity(int qty) {
        if (qty < 0) throw utils::ValidationException("Quantity must be a whole number, 0 or more.", "totalQuantity");
        totalQuantity_ = qty;
    }

    /** OOP Concept: Operator Overloading — sorts items alphabetically by name. */
    bool operator<(const Item& other) const noexcept {
        return name_ < other.name_;
    }

private:
    std::string id_;
    std::string name_;
    int totalQuantity_ = 0;

    friend void to_json(nlohmann::json& j, const Item& i) {
        j = {{"id", i.id_}, {"name", i.name_}, {"totalQuantity", i.totalQuantity_}};
    }
    friend void from_json(const nlohmann::json& j, Item& i) {
        i.id_ = j.at("id").get<std::string>();
        i.name_ = j.at("name").get<std::string>();
        i.totalQuantity_ = j.at("totalQuantity").get<int>();
    }
};

} // namespace ledger::models
