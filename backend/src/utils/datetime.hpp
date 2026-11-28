#pragma once

#include <array>
#include <cctype>
#include <cstdio>
#include <ctime>
#include <iomanip>
#include <sstream>
#include <string>

namespace ledger::utils::datetime {

inline constexpr const char* DAY_START = "08:00";
inline constexpr const char* DAY_END = "18:00";

inline std::tm toUtcTm(std::time_t t) {
    std::tm out{};
#ifdef _WIN32
    gmtime_s(&out, &t);
#else
    gmtime_r(&t, &out);
#endif
    return out;
}

inline std::tm istNowTm() {
    // Asia/Kolkata is fixed at UTC+05:30 (no DST).
    std::time_t now = std::time(nullptr) + (5 * 3600 + 30 * 60);
    return toUtcTm(now);
}

inline std::string todayIst() {
    std::tm tm = istNowTm();
    char buf[16];
    std::snprintf(buf, sizeof(buf), "%04d-%02d-%02d", tm.tm_year + 1900, tm.tm_mon + 1, tm.tm_mday);
    return std::string(buf);
}

inline std::string nowTimeIst() {
    std::tm tm = istNowTm();
    char buf[16];
    std::snprintf(buf, sizeof(buf), "%02d:%02d", tm.tm_hour, tm.tm_min);
    return std::string(buf);
}

inline std::string nowIsoUtc() {
    std::tm tm = toUtcTm(std::time(nullptr));
    char buf[32];
    std::snprintf(buf, sizeof(buf), "%04d-%02d-%02dT%02d:%02d:%02d.000Z",
                  tm.tm_year + 1900, tm.tm_mon + 1, tm.tm_mday,
                  tm.tm_hour, tm.tm_min, tm.tm_sec);
    return std::string(buf);
}

inline bool isLeapYear(int y) {
    return (y % 4 == 0 && y % 100 != 0) || (y % 400 == 0);
}

inline int daysInMonth(int y, int m) {
    static constexpr std::array<int, 12> days{31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31};
    if (m == 2 && isLeapYear(y)) return 29;
    return days[static_cast<size_t>(m - 1)];
}

inline bool parseDate(const std::string& d, int& y, int& m, int& day) {
    if (d.size() != 10 || d[4] != '-' || d[7] != '-') return false;
    for (size_t i = 0; i < d.size(); ++i) {
        if (i == 4 || i == 7) continue;
        if (!std::isdigit(static_cast<unsigned char>(d[i]))) return false;
    }
    y = std::stoi(d.substr(0, 4));
    m = std::stoi(d.substr(5, 2));
    day = std::stoi(d.substr(8, 2));
    if (m < 1 || m > 12) return false;
    if (day < 1 || day > daysInMonth(y, m)) return false;
    return true;
}

inline bool isDate(const std::string& d) {
    int y = 0, m = 0, day = 0;
    return parseDate(d, y, m, day);
}

inline bool isTime(const std::string& t) {
    if (t.size() != 5 || t[2] != ':') return false;
    if (!std::isdigit(static_cast<unsigned char>(t[0])) ||
        !std::isdigit(static_cast<unsigned char>(t[1])) ||
        !std::isdigit(static_cast<unsigned char>(t[3])) ||
        !std::isdigit(static_cast<unsigned char>(t[4]))) {
        return false;
    }
    int hh = std::stoi(t.substr(0, 2));
    int mm = std::stoi(t.substr(3, 2));
    return hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59;
}

/** Returns "MON".."SAT", or "" if Sunday or invalid date. */
inline std::string weekdayOf(const std::string& date) {
    int y = 0, m = 0, d = 0;
    if (!parseDate(date, y, m, d)) return "";
    // Tomohiko Sakamoto's algorithm: 0=SUN, 1=MON, ..., 6=SAT
    static constexpr int t[] = {0, 3, 2, 5, 0, 3, 5, 1, 4, 6, 2, 4};
    int yy = y;
    if (m < 3) yy -= 1;
    int dow = (yy + yy / 4 - yy / 100 + yy / 400 + t[m - 1] + d) % 7;
    static constexpr const char* names[] = {"", "MON", "TUE", "WED", "THU", "FRI", "SAT"};
    return names[dow];
}

/** Returns full day name e.g. "Monday", "Sunday". */
inline std::string fullDayNameOf(const std::string& date) {
    int y = 0, m = 0, d = 0;
    if (!parseDate(date, y, m, d)) return "";
    static constexpr int t[] = {0, 3, 2, 5, 0, 3, 5, 1, 4, 6, 2, 4};
    int yy = y;
    if (m < 3) yy -= 1;
    int dow = (yy + yy / 4 - yy / 100 + yy / 400 + t[m - 1] + d) % 7;
    static constexpr const char* names[] = {"Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"};
    return names[dow];
}

inline bool overlaps(const std::string& aStart, const std::string& aEnd,
                     const std::string& bStart, const std::string& bEnd) {
    return aStart < bEnd && bStart < aEnd;
}

inline std::string addDays(const std::string& date, int offset) {
    int y = 0, m = 0, d = 0;
    if (!parseDate(date, y, m, d)) return date;
    std::tm tm{};
    tm.tm_year = y - 1900;
    tm.tm_mon = m - 1;
    tm.tm_mday = d + offset;
    tm.tm_hour = 12;
    std::time_t t = std::mktime(&tm);
    std::tm* res = std::localtime(&t);
    char buf[16];
    std::snprintf(buf, sizeof(buf), "%04d-%02d-%02d", res->tm_year + 1900, res->tm_mon + 1, res->tm_mday);
    return std::string(buf);
}

inline std::string formatLongDate(const std::string& date) {
    int y = 0, m = 0, d = 0;
    if (!parseDate(date, y, m, d)) return date;
    static constexpr const char* months[] = {
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December"
    };
    std::ostringstream oss;
    oss << d << " " << months[m - 1] << " " << y;
    return oss.str();
}

} // namespace ledger::utils::datetime
