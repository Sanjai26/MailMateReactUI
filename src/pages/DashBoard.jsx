import { useEffect, useState } from "react";
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    Title,
    Tooltip,
    Legend
} from "chart.js";
import { Line } from "react-chartjs-2";
import Breadcrumb from "../layouts/Breadcrumb";
import { getDashboardChart, getDashboardSummary } from "../service/dashboardService";
import "../css/dashboard.css";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend);

const salesChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
        legend: {
            position: "top"
        },
        title: {
            display: true,
            text: "Mail Scheduled"
        }
    }
};

const customerMetrics = [
    { label: "Total Customers", key: "totalCustomers", icon: "bi-people", color: "blue" },
    { label: "Active Customers", key: "totalActiveCustomers", icon: "bi-person-check", color: "green" },
    { label: "Inactive Customers", key: "totalInActiveCustomers", icon: "bi-person-dash", color: "orange" },
];

const dashboardMetrics = [
    { label: "Mail Templates", key: "totalMailTemplate", icon: "bi-envelope-paper", color: "purple" },
    { label: "Scheduler Templates", key: "totalSchedulerTemplates", icon: "bi-calendar-event", color: "cyan" },
    { label: "Scheduler Mails", key: "totalSchedulerMails", icon: "bi-send", color: "pink" },
];

const scheduledPeriods = [
    { label: "Today's Scheduled", key: "todayScheduled" },
    { label: "This Week Scheduled", key: "thisWeekScheduled" },
    { label: "This Month Scheduled", key: "thisMonthScheduled" },
];

const scheduledStatuses = [
    { label: "Pending", key: "pending" },
    { label: "Sent", key: "sent" },
    { label: "Failed", key: "failed" },
];

const toChartData = (response) => {
    const isCountMap = (value) => (
        value !== null
        && typeof value === "object"
        && !Array.isArray(value)
        && Object.values(value).every((count) => Number.isFinite(count))
    );

    if (!response || !isCountMap(response.failed) || !isCountMap(response.sent)) {
        throw new Error("The chart response must include failed and sent date counts.");
    }

    const labels = [...new Set([...Object.keys(response.failed), ...Object.keys(response.sent)])];

    return {
        labels,
        datasets: [
            {
                label: "Failed",
                data: labels.map((label) => response.failed[label] ?? 0),
                borderColor: "rgb(255, 70, 88)",
                backgroundColor: "rgba(220, 53, 69, 0.2)",
               
            },
            {
                label: "Sent",
                data: labels.map((label) => response.sent[label] ?? 0),
                borderColor: "rgb(34, 243, 146)",
                backgroundColor: "rgba(25, 135, 84, 0.2)",
                
            }
        ]
    };
};

function Metric({ label, value, icon, color }) {
    return (
        <div className="dashboard-metric">
            <div className={`dashboard-metric-icon dashboard-metric-icon-${color}`} aria-hidden="true">
                <i className={`bi ${icon}`} />
            </div>
            <div>
                <p className="dashboard-metric-label">{label}</p>
                <p className="dashboard-metric-value">{value}</p>
            </div>
        </div>
    );
}

function DashBoard() {
    const [dashboardData, setDashboardData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [dateRange, setDateRange] = useState("LAST_7_DAYS");
    const [chartData, setChartData] = useState(null);
    const [chartLoading, setChartLoading] = useState(false);
    const [chartError, setChartError] = useState("");

    useEffect(() => {
        const fetchDashboardSummary = async () => {
            try {
                setDashboardData(await getDashboardSummary());
            } catch (fetchError) {
                console.error(fetchError);
                setError("Failed to load dashboard metrics.");
            } finally {
                setLoading(false);
            }
        };

        fetchDashboardSummary();
    }, []);

    useEffect(() => {
        let isCurrentRequest = true;

        const fetchChart = async () => {
            setChartLoading(true);
            setChartError("");

            try {
                const response = await getDashboardChart(dateRange);
                const nextChartData = toChartData(response);
                if (isCurrentRequest) {
                    setChartData(nextChartData);
                }
            } catch (fetchError) {
                console.error(fetchError);
                if (isCurrentRequest) {
                    setChartError(fetchError.message || "Failed to load chart data.");
                }
            } finally {
                if (isCurrentRequest) {
                    setChartLoading(false);
                }
            }
        };

        fetchChart();

        return () => {
            isCurrentRequest = false;
        };
    }, [dateRange]);

    return (
        <div className="dashboard-page container-fluid py-1">
            <div className="mb-2 border-bottom">
                <Breadcrumb items={[{ label: "Administration" }, { label: "Dashboard" }]} />
            </div>
            <header className="dashboard-heading">
                <h1>Dashboard</h1>
                <p>Here&apos;s an overview of your mail operations.</p>
            </header>
            {loading && <p role="status">Loading dashboard metrics...</p>}
            {error && <div className="alert alert-danger py-2" role="alert">{error}</div>}
            <section className="dashboard-metrics" aria-label="Dashboard summary">
                <article className="dashboard-metric-card dashboard-customer-card" aria-label="Customer summary">
                    <h2 className="dashboard-customer-title">Customers</h2>
                    <div className="dashboard-customer-stats">
                        {customerMetrics.map(({ key, ...metric }) => (
                            <Metric key={metric.label} {...metric} value={dashboardData?.[key] ?? "..."} />
                        ))}
                    </div>
                </article>
                {dashboardMetrics.map(({ label, key, icon, color }) => (
                    <article className="dashboard-metric-card" key={label}>
                        <Metric label={label} value={dashboardData?.[key] ?? "..."} icon={icon} color={color} />
                    </article>
                ))}
                {scheduledPeriods.map(({ label, key }) => (
                    <article className="dashboard-metric-card dashboard-scheduled-card" key={key}>
                        <h2 className="dashboard-scheduled-title">{label}</h2>
                        <div className="dashboard-scheduled-stats">
                            {scheduledStatuses.map((status) => (
                                <div className={`dashboard-scheduled-stat dashboard-scheduled-${status.key}`} key={status.key}>
                                    <span>{status.label}</span>
                                    <strong>{dashboardData?.[key]?.[status.key] ?? "..."}</strong>
                                </div>
                            ))}
                        </div>
                    </article>
                ))}
            </section>
            <section className="dashboard-chart-section" aria-label="Sales chart">
                <article className="dashboard-chart-card">
                    <div className="dashboard-chart-controls">
                        <label htmlFor="dashboard-date-range">Date range</label>
                        <select
                            id="dashboard-date-range"
                            className="form-select"
                            value={dateRange}
                            onChange={(event) => setDateRange(event.target.value)}
                        >
                            <option value="LAST_7_DAYS">Last 7 days</option>
                            <option value="LAST_30_DAYS">Last 30 days</option>
                            <option value="LAST_6_MONTHS">Last 6 months</option>
                            <option value="LAST_12_MONTHS">Last 1 year</option>
                        </select>
                    </div>
                    {chartError && <div className="alert alert-danger py-2" role="alert">{chartError}</div>}
                    <div className="dashboard-chart-content">
                        {!chartError && chartLoading && <p role="status">Loading chart data...</p>}
                        {!chartError && !chartLoading && chartData && <Line data={chartData} options={salesChartOptions} />}
                        {!chartError && !chartLoading && !chartData && (
                            <p className="dashboard-chart-placeholder">Chart data is not available.</p>
                        )}
                    </div>
                </article>
            </section>
        </div>
    );
}

export default DashBoard;