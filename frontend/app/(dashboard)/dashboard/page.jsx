"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { apiClient } from "../../../lib/api";
import { toast } from "react-toastify";
import Link from "next/link";
import CurrentSessionBanner from "../components/CurrentSessionBanner";
import { StockReconciliationCard } from "./components/StockReconciliation";
import { PageShell, PageHeader, PageLoading } from "../components/shell";
import { useAuth } from "../../../contexts/AuthContext";
import { todayYmd } from "../../../lib/time";
import { sumReceivedByMethod } from "../../../lib/payments";

/** Operational home for cashiers and admins (open session, sales, stock). */
export default function CashierDashboard() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [loading, setLoading] = useState(true);
  const [currentSession, setCurrentSession] = useState(null);
  const [currentSessionSales, setCurrentSessionSales] = useState([]);
  const [todaySession, setTodaySession] = useState(null);
  const [stats, setStats] = useState({
    todaySales: 0,
    todayRevenue: 0,
    cashReceived: 0,
    mpesaReceived: 0,
    creditOutstanding: 0,
    unpaidSales: 0,
    activeProducts: 0,
  });

  useEffect(() => {
    if (authLoading) return;
    loadDashboardData();
  }, [authLoading]);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      const today = todayYmd();

      const [sessionRes, todaySessionsRes, todaySalesRes, productsRes] = await Promise.all([
        apiClient.stockSessions.getCurrent(),
        apiClient.stockSessions.getAll({ dateFrom: today, dateTo: today }),
        apiClient.sales.getAll({ dateFrom: today, dateTo: today }),
        apiClient.products.getActive(),
      ]);

      const openSession = sessionRes.data;
      const todaySessions = todaySessionsRes.data || [];
      const latestToday =
        todaySessions.slice().sort((a, b) => Number(b.id) - Number(a.id))[0] || null;
      setTodaySession(latestToday);

      if (openSession) {
        const sessionWithStats =
          todaySessions.find((s) => s.id === openSession.id) || openSession;
        setCurrentSession(sessionWithStats);

        const openSalesRes = await apiClient.sales.getAll({ sessionId: openSession.id });
        setCurrentSessionSales(openSalesRes.data || []);
      } else {
        setCurrentSession(null);
        setCurrentSessionSales([]);
      }

      // "Today" cards always use the calendar day (same idea as the owner app),
      // not only the currently open session — otherwise a closed day looks empty.
      const sales = todaySalesRes.data || [];
      const paidSales = sales.filter((s) => s.paymentStatus === "PAID");
      const unpaidSales = sales.filter(
        (s) => s.paymentStatus === "PENDING" || s.paymentStatus === "PARTIAL",
      );
      const byMethod = sumReceivedByMethod(sales);
      const activeProducts = productsRes.data || [];

      setStats({
        todaySales: sales.length,
        todayRevenue: paidSales.reduce((sum, s) => sum + parseFloat(s.totalAmount || 0), 0),
        cashReceived: byMethod.cash,
        mpesaReceived: byMethod.mpesa,
        creditOutstanding: byMethod.creditOutstanding,
        unpaidSales: unpaidSales.length,
        activeProducts: activeProducts.length,
      });
    } catch (error) {
      console.error("Error loading dashboard data:", error);
      toast.error("Failed to load dashboard data");
    } finally {
      setLoading(false);
    }
  };

  const handleOpenSession = () => {
    router.push("/dashboard/stock");
  };

  if (authLoading) {
    return (
      <PageShell>
        <PageLoading message="Loading…" />
      </PageShell>
    );
  }

  if (loading) {
    return (
      <PageShell>
        <PageLoading message="Loading dashboard…" />
      </PageShell>
    );
  }

  return (
    <PageShell className="space-y-8">
      <PageHeader
        title="ToshaCity Butchery Dashboard"
        subtitle="Welcome back! Here's today's overview."
      >
        {!currentSession ? (
          <button
            type="button"
            onClick={handleOpenSession}
            className="bg-blue-900 text-white px-4 py-2 rounded-md hover:bg-[#1e88b5] transition-colors text-sm min-h-[44px]"
          >
            Open Stock Session
          </button>
        ) : (
          <Link
            href="/dashboard/sales/new"
            className="inline-flex items-center bg-green-600 text-white px-4 py-2 rounded-md hover:bg-green-700 transition-colors text-sm min-h-[44px]"
          >
            New Sale
          </Link>
        )}
      </PageHeader>

      {currentSession && currentSession.status === "OPEN" && (
        <CurrentSessionBanner
          session={currentSession}
          sales={currentSessionSales}
          onViewSession={() => router.push(`/dashboard/stock?sessionId=${currentSession.id}`)}
        />
      )}

      {!currentSession && (
        <div className="bg-yellow-50 border-2 border-yellow-200 p-6 rounded-xl shadow-sm">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">No Active Session</h3>
              <p className="text-sm text-gray-600">
                {todaySession
                  ? "Today’s session is closed. Figures below are still for today."
                  : "Open a stock session to start selling."}
              </p>
            </div>
            <button
              onClick={handleOpenSession}
              className="bg-yellow-600 text-white px-4 py-2 rounded-md hover:bg-yellow-700 transition-colors text-sm shrink-0"
            >
              Open Session
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-5">
        <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-200">
          <p className="text-sm text-gray-600">Today&apos;s Sales</p>
          <p className="text-2xl font-bold text-gray-900 mt-1">{stats.todaySales}</p>
        </div>

        <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-200">
          <p className="text-sm text-gray-600">Today&apos;s Revenue</p>
          <p className="text-2xl font-bold text-gray-900 mt-1">
            KES {stats.todayRevenue.toLocaleString("en-KE", { minimumFractionDigits: 2 })}
          </p>
          <p className="text-xs text-gray-500 mt-1">Paid sales only</p>
        </div>

        <div className="bg-emerald-50 p-5 rounded-xl shadow-sm border border-emerald-200">
          <p className="text-sm text-emerald-800">Cash (till)</p>
          <p className="text-2xl font-bold text-emerald-900 mt-1">
            KES {stats.cashReceived.toLocaleString("en-KE", { minimumFractionDigits: 2 })}
          </p>
          <p className="text-xs text-emerald-700/80 mt-1">Received in cash</p>
        </div>

        <div className="bg-sky-50 p-5 rounded-xl shadow-sm border border-sky-200">
          <p className="text-sm text-sky-800">M-Pesa</p>
          <p className="text-2xl font-bold text-sky-900 mt-1">
            KES {stats.mpesaReceived.toLocaleString("en-KE", { minimumFractionDigits: 2 })}
          </p>
          <p className="text-xs text-sky-700/80 mt-1">Received by M-Pesa</p>
        </div>

        <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-200">
          <p className="text-sm text-gray-600">Still on credit</p>
          <p className="text-2xl font-bold text-amber-700 mt-1">
            KES {stats.creditOutstanding.toLocaleString("en-KE", { minimumFractionDigits: 2 })}
          </p>
          <p className="text-xs text-gray-500 mt-1">{stats.unpaidSales} unpaid / partial</p>
        </div>

        <div className="bg-white p-5 rounded-xl shadow-sm border border-gray-200">
          <p className="text-sm text-gray-600">Active Products</p>
          <p className="text-2xl font-bold text-gray-900 mt-1">{stats.activeProducts}</p>
        </div>
      </div>

      <StockReconciliationCard sessionId={currentSession?.id || todaySession?.id} />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <Link
          href="/dashboard/stock"
          className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 hover:border-blue-900/40 hover:shadow-md transition-all"
        >
          <h3 className="font-semibold text-gray-900 mb-2">Stock Management</h3>
          <p className="text-sm text-gray-600">Manage opening stock, incoming stock, and closing stock</p>
        </Link>

        <Link
          href="/dashboard/sales/new"
          className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 hover:border-green-600/50 hover:shadow-md transition-all"
        >
          <h3 className="font-semibold text-gray-900 mb-2">New Sale</h3>
          <p className="text-sm text-gray-600">Create a new sale and generate receipt</p>
        </Link>

        <Link
          href="/dashboard/sales"
          className="bg-white p-6 rounded-xl shadow-sm border border-gray-200 hover:border-[#0D47A1]/35 hover:shadow-md transition-all"
        >
          <h3 className="font-semibold text-gray-900 mb-2">View Sales</h3>
          <p className="text-sm text-gray-600">View all sales and manage payments</p>
        </Link>
      </div>
    </PageShell>
  );
}
