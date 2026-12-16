import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "@/App";
import { Providers } from "@/composition/providers";
import { RegisterSW } from "@/components/RegisterSW";
import "@/styles/globals.css";

const root = document.getElementById("root");

if (!root) {
  throw new Error("No se encontró el elemento raíz de la aplicación.");
}

createRoot(root).render(
  <StrictMode>
    <Providers>
      <App />
      <RegisterSW />
    </Providers>
  </StrictMode>
);
