#pragma once

#include <nlohmann/json.hpp>
#include <string>

namespace ledger::models {

/**
 * OOP Concept: Encapsulation
 * Represents a student club belonging to an academic department.
 */
class Club {
public:
    Club() = default;
    Club(std::string id, std::string name, std::string department)
        : id_(std::move(id)), name_(std::move(name)), department_(std::move(department)) {}

    const std::string& id() const noexcept { return id_; }
    const std::string& name() const noexcept { return name_; }
    const std::string& department() const noexcept { return department_; }

private:
    std::string id_;
    std::string name_;
    std::string department_;

    friend void to_json(nlohmann::json& j, const Club& c) {
        j = {{"id", c.id_}, {"name", c.name_}, {"department", c.department_}};
    }
    friend void from_json(const nlohmann::json& j, Club& c) {
        c.id_ = j.at("id").get<std::string>();
        c.name_ = j.at("name").get<std::string>();
        c.department_ = j.at("department").get<std::string>();
    }
};

} // namespace ledger::models
