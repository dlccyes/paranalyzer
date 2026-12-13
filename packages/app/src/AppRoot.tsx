import { useMemo } from "react";
import { createHashRouter, RouterProvider } from "react-router-dom";
import { useEffect } from "react";
import { FlightsListScreen } from "./screens/FlightsListScreen";
import { FlightDetailScreen } from "./screens/FlightDetailScreen";
import { ManualFlightScreen } from "./screens/ManualFlightScreen";
import { SettingsScreen } from "./screens/SettingsScreen";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { initAutoBackup } from "./data/drive";

export function AppRoot() {
  useEffect(() => initAutoBackup(), []);

  const router = useMemo(
    () =>
      createHashRouter([
        { path: "/", element: <FlightsListScreen /> },
        { path: "/flight/new", element: <ManualFlightScreen /> },
        { path: "/flight/:id", element: <FlightDetailScreen /> },
        { path: "/flight/:id/edit", element: <ManualFlightScreen /> },
        { path: "/settings", element: <SettingsScreen /> },
      ]),
    [],
  );

  return (
    <ErrorBoundary>
      <RouterProvider router={router} />
    </ErrorBoundary>
  );
}
