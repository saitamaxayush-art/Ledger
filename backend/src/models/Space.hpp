#pragma once

#include "Enums.hpp"
#include "../utils/exceptions.hpp"
#include <nlohmann/json.hpp>
#include <string>

namespace ledger::models {

/**
 * OOP Concept: Encapsulation & Operator Overloading
 * Represents a campus room/hall/open area with built-in validation and name-based sorting.
 */
class Space {
public:
    Space() = default;
    Space(std::string id, std::string name, SpaceType type, std::string building, int floor, int capacity)
        : id_(std::move(id)) {
        setName(std::move(name));
        type_ = type;
        setBuilding(std::move(building));
        setFloor(floor);
        setCapacity(capacity);
    }

    const std::string& id() const noexcept { return id_; }
    const std::string& name() const noexcept { return name_; }
    SpaceType type() const noexcept { return type_; }
    const std::string& building() const noexcept { return building_; }
    int floor() const noexcept { return floor_; }
    int capacity() const noexcept { return capacity_; }

    void setName(std::string name) {
        if (name.empty()) throw utils::ValidationException("Give the space a name.", "name");
        name_ = std::move(name);
    }
    void setType(SpaceType t) noexcept { type_ = t; }
    void setBuilding(std::string building) {
        if (building.empty()) throw utils::ValidationException("Say which building the space is in.", "building");
        building_ = std::move(building);
    }
    void setFloor(int floor) {
        if (floor < 0 || floor > 20) throw utils::ValidationException("Floor must be a whole number from 0 to 20.", "floor");
        floor_ = floor;
    }
    void setCapacity(int capacity) {
        if (capacity < 1) throw utils::ValidationException("Capacity must be a whole number above 0.", "capacity");
        capacity_ = capacity;
    }

    /** OOP Concept: Operator Overloading — sorts spaces alphabetically by name. */
    bool operator<(const Space& other) const noexcept {
        return name_ < other.name_;
    }

private:
    std::string id_;
    std::string name_;
    SpaceType type_ = SpaceType::CLASSROOM;
    std::string building_;
    int floor_ = 0;
    int capacity_ = 1;

    friend void to_json(nlohmann::json& j, const Space& s) {
        j = {
            {"id", s.id_},
            {"name", s.name_},
            {"type", toString(s.type_)},
            {"building", s.building_},
            {"floor", s.floor_},
            {"capacity", s.capacity_}
        };
    }
    friend void from_json(const nlohmann::json& j, Space& s) {
        s.id_ = j.at("id").get<std::string>();
        s.name_ = j.at("name").get<std::string>();
        s.type_ = parseSpaceType(j.at("type").get<std::string>());
        s.building_ = j.at("building").get<std::string>();
        s.floor_ = j.at("floor").get<int>();
        s.capacity_ = j.at("capacity").get<int>();
    }
};

} // namespace ledger::models
