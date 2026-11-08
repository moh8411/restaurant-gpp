import type { LucideIcon } from "lucide-react";
import Link from "next/link";

import {
    Banknote,
    CalendarDays,
    ChartColumnIncreasing,
    ChefHat,
    ClipboardList,
    Receipt,
    UsersRound,
    Wallet,
} from "lucide-react";

export type ReportsData = {
    summary: {
        total_visits: number;
        iraqi_visits: number;
        pakistani_visits: number;
        bill_count: number;
        consumption_count: number;
        purchases_iqd: string;
        purchases_usd: string;
        usd_converted_iqd: string;
        total_iqd_equivalent: string;
    };
    daily: {
        date: string;
        breakfast: number;
        lunch: number;
        dinner: number;
        total: number;
        entry_count: number;
        spent_iqd: string;
        spent_usd: string;
        spent_iqd_equivalent: string;
    }[];
    companies: {
        company_id: string;
        name: string;
        iraqi: number;
        pakistani: number;
        total: number;
    }[];
    consumption: {
        food_item_id: string;
        name_ar: string;
        unit: string;
        quantity: string;
    }[];
    food_purchases: {
        food_item_id: string;
        name_ar: string;
        unit: string;
        quantity: string;
        spent_iqd: string;
        spent_usd: string;
        iqd_equivalent: string;
    }[];
};
export type ReportInventoryItem = {
    id: string;
    name_ar: string;
    unit: string;
    remaining: string;
    is_active: boolean;
    is_low_stock: boolean;
};
type Props = {
    data: ReportsData;
    from: string;
    to: string;
    today: string;
    inventory: ReportInventoryItem[];
};

// Format PostgreSQL numeric strings without
// losing precision through JavaScript Number.
function formatNumeric(
    value: string | number,
    minimumDecimals = 0
) {
    const text = String(value);

    if (!/^-?\d+(\.\d+)?$/.test(text)) {
        return text;
    }

    const negative = text.startsWith("-");
    const unsigned = negative ? text.slice(1) : text;

    const [whole, fraction = ""] = unsigned.split(".");

    const formattedWhole =
        BigInt(whole).toLocaleString("en-US");

    const decimals = fraction
        .replace(/0+$/, "")
        .padEnd(minimumDecimals, "0");

    return `${negative ? "-" : ""}${formattedWhole}${decimals ? `.${decimals}` : ""
        }`;
}

function displayUnit(unit: string) {
    return unit === "l" ? "L" : unit;
}

function dateLabel(date: string) {
    return new Date(`${date}T12:00:00Z`)
        .toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short",
            timeZone: "UTC",
        });
}

function daysBefore(date: string, days: number) {
    const value = new Date(`${date}T12:00:00Z`);

    value.setUTCDate(value.getUTCDate() - days);

    return value.toISOString().slice(0, 10);
}

function MetricCard({
    label,
    value,
    description,
    icon: Icon,
}: {
    label: string;
    value: string;
    description: string;
    icon: LucideIcon;
}) {
    return (
        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-slate-500">
                    {label}
                </p>

                <Icon
                    size={20}
                    className="shrink-0 text-emerald-700"
                />
            </div>

            <p className="mt-3 break-words text-2xl font-bold text-slate-900 sm:text-3xl">
                {value}
            </p>

            <p className="mt-2 text-xs text-slate-500">
                {description}
            </p>
        </div>
    );
}

// =====================================
// REPORT FILTERS
// =====================================
function ReportFilters({
    from,
    to,
    today,
}: {
    from: string;
    to: string;
    today: string;
}) {
    const presets = [
        {
            label: "Today",
            from: today,
        },
        {
            label: "Last 7 Days",
            from: daysBefore(today, 6),
        },
        {
            label: "Last 30 Days",
            from: daysBefore(today, 29),
        },
    ];

    return (
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2">
                <CalendarDays
                    size={20}
                    className="text-emerald-700"
                />

                <h2 className="font-bold text-slate-900">
                    Report Date Range
                </h2>
            </div>

            <div className="flex flex-wrap gap-2">
                {presets.map((preset) => (
                    <Link
                        key={preset.label}
                        href={`/dashboard/reports?from=${preset.from}&to=${today}`}
                        className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                    >
                        {preset.label}
                    </Link>
                ))}
            </div>

            <form
                action="/dashboard/reports"
                method="get"
                className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]"
            >
                <div>
                    <label className="mb-2 block text-xs font-semibold text-slate-600">
                        From Date
                    </label>

                    <input
                        key={`from-${from}`}
                        type="date"
                        name="from"
                        defaultValue={from}
                        max={today}
                        required
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-900"
                    />
                </div>

                <div>
                    <label className="mb-2 block text-xs font-semibold text-slate-600">
                        To Date
                    </label>

                    <input
                        key={`to-${to}`}
                        type="date"
                        name="to"
                        defaultValue={to}
                        max={today}
                        required
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm text-slate-900"
                    />
                </div>

                <button
                    type="submit"
                    className="self-end rounded-xl bg-emerald-800 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-900"
                >
                    Generate Report
                </button>
            </form>

            <p className="text-xs text-slate-500">
                Select a period of up to 366 calendar days.
                All values come from saved Restaurant GPP records.
            </p>
        </div>
    );
}

// =====================================
// MEAL ATTENDANCE TREND
// =====================================
function AttendanceTrend({
    daily,
}: {
    daily: ReportsData["daily"];
}) {
    const recent = daily.slice(-14);

    const maximum = Math.max(
        1,
        ...recent.map((day) => day.total)
    );

    return (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2">
                <ChartColumnIncreasing
                    size={21}
                    className="text-emerald-700"
                />
                <div>
                    <h2 className="font-bold text-slate-900">
                        Meal Attendance Trend
                    </h2>

                    <p className="mt-1 text-xs text-slate-500">
                        Last 14 days of the selected period
                    </p>
                </div>
            </div>

            <div className="flex flex-wrap gap-4 text-xs text-slate-600">
                <span className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded bg-emerald-800" />
                    Breakfast
                </span>

                <span className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded bg-emerald-400" />
                    Lunch
                </span>

                <span className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded bg-amber-400" />
                    Dinner
                </span>
            </div>

            <div className="space-y-3">
                {recent.map((day) => (
                    <div
                        key={day.date}
                        className="grid grid-cols-[52px_minmax(0,1fr)_46px] items-center gap-3"
                    >
                        <span className="text-xs text-slate-500">
                            {dateLabel(day.date)}
                        </span>

                        <div className="h-6 overflow-hidden rounded-md bg-slate-100">
                            <div
                                className="flex h-full"
                                style={{
                                    width: `${(day.total / maximum) * 100}%`,
                                }}
                            >
                                <div
                                    className="bg-emerald-800"
                                    style={{
                                        width: `${day.total
                                                ? (day.breakfast / day.total) * 100
                                                : 0
                                            }%`,
                                    }}
                                />

                                <div
                                    className="bg-emerald-400"
                                    style={{
                                        width: `${day.total
                                                ? (day.lunch / day.total) * 100
                                                : 0
                                            }%`,
                                    }}
                                />

                                <div
                                    className="bg-amber-400"
                                    style={{
                                        width: `${day.total
                                                ? (day.dinner / day.total) * 100
                                                : 0
                                            }%`,
                                    }}
                                />
                            </div>
                        </div>

                        <span className="text-right text-xs font-semibold text-slate-700">
                            {day.entry_count > 0
                                ? formatNumeric(day.total)
                                : "—"}
                        </span>
                    </div>
                ))}
            </div>

            <p className="text-xs text-slate-400">
                A dash means no attendance was recorded for that day.
                It does not necessarily mean nobody visited.
            </p>
        </section>
    );
}

// =====================================
// MAIN REPORT DASHBOARD
// =====================================
export default function ReportsDashboard({
    data,
    from,
    to,
    today,
    inventory,
}: Props) {
    const { summary } = data;

    return (
        <div className="space-y-6">
            {/* Heading */}
            <div>
                <p className="text-sm font-semibold text-emerald-700">
                    Administration
                </p>

                <h1 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">
                    Reports & Analytics
                </h1>

                <p className="mt-2 text-sm text-slate-500">
                    Restaurant performance, food spending,
                    and attendance analysis.
                </p>
            </div>

            <ReportFilters
                from={from}
                to={to}
                today={today}
            />

            {/* Attendance summary */}
            <section className="space-y-3">
                <h2 className="text-lg font-bold text-slate-900">
                    Attendance Overview
                </h2>

                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    <MetricCard
                        label="Total Meal Visits"
                        value={formatNumeric(summary.total_visits)}
                        description="All three meals"
                        icon={UsersRound}
                    />

                    <MetricCard
                        label="Iraqi Visits"
                        value={formatNumeric(summary.iraqi_visits)}
                        description="All companies"
                        icon={UsersRound}
                    />

                    <MetricCard
                        label="Pakistani Visits"
                        value={formatNumeric(summary.pakistani_visits)}
                        description="All companies"
                        icon={UsersRound}
                    />

                    <MetricCard
                        label="Purchase Bills"
                        value={formatNumeric(summary.bill_count)}
                        description="Saved bills"
                        icon={Receipt}
                    />
                </div>
            </section>

            {/* Financial summary */}
            <section className="space-y-3">
                <h2 className="text-lg font-bold text-slate-900">
                    Purchase Spending
                </h2>

                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    <MetricCard
                        label="Purchases in IQD"
                        value={`${formatNumeric(summary.purchases_iqd)} IQD`}
                        description="Bills originally paid in IQD"
                        icon={Banknote}
                    />

                    <MetricCard
                        label="Purchases in USD"
                        value={`$${formatNumeric(summary.purchases_usd, 2)}`}
                        description="Bills originally paid in USD"
                        icon={Wallet}
                    />

                    <MetricCard
                        label="Total IQD Equivalent"
                        value={`${formatNumeric(summary.total_iqd_equivalent)} IQD`}
                        description="All purchases converted using saved bill rates"
                        icon={Banknote}
                    />
                </div>

                <p className="text-xs text-slate-500">
                    USD bills use the exchange rate saved on each
                    purchase bill. These are purchase expenses,
                    not the cost of food consumed during the period.
                </p>
            </section>

            {/* Trend and additional metrics */}
            <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(260px,0.7fr)]">
                <AttendanceTrend daily={data.daily} />

                <div className="space-y-4">
                    <MetricCard
                        label="Cooking Records"
                        value={formatNumeric(summary.consumption_count)}
                        description="Breakfast, lunch, and dinner consumption entries"
                        icon={ChefHat}
                    />

                    <MetricCard
                        label="USD Converted to IQD"
                        value={`${formatNumeric(summary.usd_converted_iqd)} IQD`}
                        description="IQD equivalent of USD purchases only"
                        icon={Wallet}
                    />
                </div>
            </div>

            {/* Company report */}
            <section className="space-y-3">
                <h2 className="text-lg font-bold text-slate-900">
                    Attendance by Company
                </h2>

                <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
                    <table className="w-full min-w-[500px] text-sm">
                        <thead className="bg-slate-50 text-left text-xs text-slate-600">
                            <tr>
                                <th className="px-4 py-4">Company</th>
                                <th className="px-4 py-4 text-right">Iraqi</th>
                                <th className="px-4 py-4 text-right">Pakistani</th>
                                <th className="px-4 py-4 text-right">Total</th>
                            </tr>
                        </thead>

                        <tbody className="divide-y divide-slate-100">
                            {data.companies.map((company) => (
                                <tr key={company.company_id}>
                                    <td className="px-4 py-3 font-semibold text-slate-900">
                                        {company.name}
                                    </td>

                                    <td className="px-4 py-3 text-right">
                                        {formatNumeric(company.iraqi)}
                                    </td>

                                    <td className="px-4 py-3 text-right">
                                        {formatNumeric(company.pakistani)}
                                    </td>

                                    <td className="px-4 py-3 text-right font-bold text-emerald-800">
                                        {formatNumeric(company.total)}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    {data.companies.length === 0 && (
                        <p className="p-6 text-center text-sm text-slate-500">
                            No company attendance recorded for this period.
                        </p>
                    )}
                </div>
            </section>

            {/* Food consumption report */}
            <section className="space-y-3">
                <h2 className="text-lg font-bold text-slate-900">
                    Food Consumption
                </h2>

                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                    {data.consumption.length === 0 ? (
                        <p className="p-6 text-center text-sm text-slate-500">
                            No food consumption records for this period.
                        </p>
                    ) : (
                        <div className="divide-y divide-slate-100">
                            {data.consumption.map((item) => (
                                <div
                                    key={item.food_item_id}
                                    className="flex items-center justify-between gap-3 px-4 py-4"
                                >
                                    <p
                                        lang="ar"
                                        dir="rtl"
                                        className="font-semibold text-slate-900"
                                    >
                                        {item.name_ar}
                                    </p>

                                    <p className="shrink-0 font-bold text-amber-700">
                                        {formatNumeric(item.quantity)}{" "}
                                        {displayUnit(item.unit)}
                                    </p>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </section>

            {/* Purchases by item */}
            <section className="space-y-3">
                <h2 className="text-lg font-bold text-slate-900">
                    Food Purchases by Item
                </h2>

                <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
                    <table className="w-full min-w-[740px] text-sm">
                        <thead className="bg-slate-50 text-left text-xs text-slate-600">
                            <tr>
                                <th className="px-4 py-4">Food Item</th>
                                <th className="px-4 py-4 text-right">Purchased</th>
                                <th className="px-4 py-4 text-right">IQD</th>
                                <th className="px-4 py-4 text-right">USD</th>
                                <th className="px-4 py-4 text-right">
                                    IQD Equivalent
                                </th>
                            </tr>
                        </thead>

                        <tbody className="divide-y divide-slate-100">
                            {data.food_purchases.map((item) => (
                                <tr key={item.food_item_id}>
                                    <td
                                        lang="ar"
                                        dir="rtl"
                                        className="px-4 py-3 font-semibold text-slate-900"
                                    >
                                        {item.name_ar}
                                    </td>

                                    <td className="px-4 py-3 text-right">
                                        {formatNumeric(item.quantity)}{" "}
                                        {displayUnit(item.unit)}
                                    </td>

                                    <td className="px-4 py-3 text-right">
                                        {formatNumeric(item.spent_iqd)}
                                    </td>

                                    <td className="px-4 py-3 text-right">
                                        {formatNumeric(item.spent_usd, 2)}
                                    </td>

                                    <td className="px-4 py-3 text-right font-bold text-emerald-800">
                                        {formatNumeric(item.iqd_equivalent)}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    {data.food_purchases.length === 0 && (
                        <p className="p-6 text-center text-sm text-slate-500">
                            No purchase items recorded for this period.
                        </p>
                    )}
                </div>
            </section>

            {/* Current inventory overview */}
            <section className="space-y-3">
                <div>
                    <h2 className="text-lg font-bold text-slate-900">
                        Current Inventory Overview
                    </h2>

                    <p className="mt-1 text-xs text-slate-500">
                        Live stock balances across all transactions.
                        Not filtered by the report date range.
                    </p>
                </div>

                <div className="grid grid-cols-3 gap-3">
                    {[
                        ["Active Items", inventory.filter(
                            (item) => item.is_active
                        ).length],
                        ["Low Stock", inventory.filter(
                            (item) =>
                                item.is_active &&
                                item.is_low_stock &&
                                Number(item.remaining) > 0
                        ).length],
                        ["Out of Stock", inventory.filter(
                            (item) =>
                                item.is_active &&
                                Number(item.remaining) <= 0
                        ).length],
                    ].map(([label, value]) => (
                        <div
                            key={String(label)}
                            className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm sm:p-5"
                        >
                            <p className="text-2xl font-bold text-slate-900">
                                {value}
                            </p>

                            <p className="mt-2 text-xs text-slate-500">
                                {label}
                            </p>
                        </div>
                    ))}
                </div>

                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                    {inventory.length === 0 ? (
                        <p className="p-5 text-sm text-slate-500">
                            No inventory items found.
                        </p>
                    ) : (
                        <div className="divide-y divide-slate-100">
                            {inventory.map((item) => (
                                <div
                                    key={item.id}
                                    className="flex items-center justify-between gap-3 px-4 py-3"
                                >
                                    <p
                                        lang="ar"
                                        dir="rtl"
                                        className="font-semibold text-slate-900"
                                    >
                                        {item.name_ar}
                                    </p>

                                    <div className="text-right">
                                        <p className="font-bold text-slate-800">
                                            {formatNumeric(item.remaining)}{" "}
                                            {displayUnit(item.unit)}
                                        </p>

                                        <p className={`mt-1 text-xs ${!item.is_active
                                                ? "text-slate-400"
                                                : Number(item.remaining) <= 0
                                                    ? "text-red-700"
                                                    : item.is_low_stock
                                                        ? "text-amber-700"
                                                        : "text-emerald-700"
                                            }`}>
                                            {!item.is_active
                                                ? "Inactive"
                                                : Number(item.remaining) <= 0
                                                    ? "Out of Stock"
                                                    : item.is_low_stock
                                                        ? "Low Stock"
                                                        : "In Stock"}
                                        </p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </section>

            {/* Full daily report */}
            <section className="space-y-3">
                <div className="flex items-center gap-2">
                    <ClipboardList
                        size={21}
                        className="text-emerald-700"
                    />
                    <h2 className="text-lg font-bold text-slate-900">
                        Daily Report
                    </h2>
                </div>

                <div className="max-h-[520px] overflow-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
                    <table className="w-full min-w-[850px] text-sm">
                        <thead className="sticky top-0 bg-slate-50 text-left text-xs text-slate-600">
                            <tr>
                                <th className="px-4 py-4">Date</th>
                                <th className="px-4 py-4 text-right">Breakfast</th>
                                <th className="px-4 py-4 text-right">Lunch</th>
                                <th className="px-4 py-4 text-right">Dinner</th>
                                <th className="px-4 py-4 text-right">Total Visits</th>
                                <th className="px-4 py-4 text-right">IQD Spent</th>
                                <th className="px-4 py-4 text-right">USD Spent</th>
                                <th className="px-4 py-4 text-right">IQD Equivalent</th>
                            </tr>
                        </thead>

                        <tbody className="divide-y divide-slate-100">
                            {data.daily.map((day) => (
                                <tr key={day.date}>
                                    <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-900">
                                        {day.date}
                                    </td>

                                    <td className="px-4 py-3 text-right">
                                        {day.entry_count ? day.breakfast : "—"}
                                    </td>

                                    <td className="px-4 py-3 text-right">
                                        {day.entry_count ? day.lunch : "—"}
                                    </td>

                                    <td className="px-4 py-3 text-right">
                                        {day.entry_count ? day.dinner : "—"}
                                    </td>

                                    <td className="px-4 py-3 text-right font-bold">
                                        {day.entry_count
                                            ? formatNumeric(day.total)
                                            : "—"}
                                    </td>

                                    <td className="px-4 py-3 text-right">
                                        {formatNumeric(day.spent_iqd)}
                                    </td>

                                    <td className="px-4 py-3 text-right">
                                        {formatNumeric(day.spent_usd, 2)}
                                    </td>

                                    <td className="px-4 py-3 text-right font-bold text-emerald-800">
                                        {formatNumeric(day.spent_iqd_equivalent)}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                <p className="text-xs text-slate-500">
                    Dates without saved attendance records show a dash.
                    The monetary columns represent purchase bills
                    dated that day.
                </p>
            </section>
        </div>
    );
}
