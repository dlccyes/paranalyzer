import { useEffect, useMemo, useSyncExternalStore } from "react";
import { createHashRouter, RouterProvider } from "react-router-dom";
import { FlightsListScreen } from "./screens/FlightsListScreen";
import { FlightDetailScreen } from "./screens/FlightDetailScreen";
import { ManualFlightScreen } from "./screens/ManualFlightScreen";
import { SettingsScreen } from "./screens/SettingsScreen";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { UpdateModal } from "./components/UpdateModal";
import { initGitHubAutoBackup } from "./data/github";
import {
  checkForAppUpdate,
  dismissAppUpdate,
  getUpdateModalInfo,
  subscribeUpdateModal,
} from "./data/updater";
import { getPlatform } from "./platform";

export function AppRoot() {
  const updateInfo = useSyncExternalStore(
    subscribeUpdateModal,
    getUpdateModalInfo,
    getUpdateModalInfo,
  );

  useEffect(() => {
    const stopGitHub = initGitHubAutoBackup();
    void getPlatform().updater?.notifyAppReady?.();

    const timer = window.setTimeout(() => {
      void checkForAppUpdate(false);
    }, 1500);

    const onVisibility = () => {
      if (typeof document !== "undefined" && !document.hidden) {
        void checkForAppUpdate(false);
      }
    };
    if (typeof document !== "undefined") {
      document.addEventListener("visibilitychange", onVisibility);
    }

    return () => {
      stopGitHub();
      window.clearTimeout(timer);
      if (typeof document !== "undefined") {
        document.removeEventListener("visibilitychange", onVisibility);
      }
    };
  }, []);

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
      {updateInfo && <UpdateModal info={updateInfo} onClose={dismissAppUpdate} />}
    </ErrorBoundary>
  );
}
