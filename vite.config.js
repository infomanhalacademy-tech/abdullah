import { defineConfig } from "vite";

export default defineConfig({
  build: {
    rollupOptions: {
      input: [
        "index.html",
        "register.html",
        "login.html",
        "admin.html",
        "portal/student.html",
        "portal/teacher.html",
        "portal/manager.html",
        "portal/admin.html"
      ]
    }
  }
});
