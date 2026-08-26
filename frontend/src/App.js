import React from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "sonner";
import Landing from "@/pages/Landing";
import Dashboard from "@/pages/Dashboard";
import OrderPortal from "@/pages/OrderPortal";
import Transactions from "@/pages/Transactions";
import DLQ from "@/pages/DLQ";
import Simulators from "@/pages/Simulators";
import Layout from "@/components/Layout";

function App() {
  return (
    <div className="App">
      <Toaster theme="dark" position="top-right" toastOptions={{ className: "font-mono" }} />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route element={<Layout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/submit" element={<OrderPortal />} />
            <Route path="/transactions" element={<Transactions />} />
            <Route path="/dlq" element={<DLQ />} />
            <Route path="/simulators" element={<Simulators />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </div>
  );
}

export default App;
