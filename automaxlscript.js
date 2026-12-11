(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);

  const screens = [
    "splash",
    "landing",
    "auth",
    "industry",
    "dashboard"
  ];

  const config = window.AUTOMAX_CONFIG || {};

  let supabaseClient = null;
  let authMode = "login";
  let currentUser = null;
  let currentProfile = null;
  let selectedIndustry = "";
  let toastTimer = null;

  // SUPABASE CONNECTION

  const isConfigured = () =>
    config.SUPABASE_URL &&
    config.SUPABASE_ANON_KEY &&
    !config.SUPABASE_URL.includes("YOUR_") &&
    !config.SUPABASE_ANON_KEY.includes("YOUR_");

  if (isConfigured() && window.supabase?.createClient) {
    supabaseClient = window.supabase.createClient(
      config.SUPABASE_URL,
      config.SUPABASE_ANON_KEY
    );
  }

  // SCREEN NAVIGATION

  function showScreen(id) {
    screens.forEach((screen) => {
      $(screen)?.classList.toggle("hidden", screen !== id);
    });

    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });
  }

  // NOTIFICATIONS

  function toast(message) {
    const element = $("toast");

    element.textContent = message;
    element.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
      element.classList.remove("show");
    }, 3200);
  }

  // LOGIN / SIGNUP MODE

  function setAuthMode(mode) {
    authMode = mode;

    const signup = mode === "signup";

    $("loginTab").classList.toggle("active", !signup);
    $("signupTab").classList.toggle("active", signup);

    $("nameField").classList.toggle("hidden", !signup);

    $("authTitle").innerHTML = signup
      ? 'Create your <span class="gradient-text">AutoMax account.</span>'
      : 'Build your business, <span class="gradient-text">your way.</span>';

    $("authSubtitle").textContent = signup
      ? "Set up your account and bring your work together."
      : "Sign in to your workspace or continue in demo mode.";

    $("authSubmit").innerHTML = signup
      ? "Create account <span>→</span>"
      : "Log in <span>→</span>";

    $("password").autocomplete = signup
      ? "new-password"
      : "current-password";
  }

  function goToAuth(mode = "login") {
    setAuthMode(mode);
    showScreen("auth");
  }

  // USER PROFILE

  function displayUser(user, nameFromForm = "") {
    currentUser = user || {
      email: "demo@automax.local"
    };

    const metadataName =
      user?.user_metadata?.full_name || "";

    const emailName =
      user?.email
        ? user.email.split("@")[0]
        : "";

    const name =
      nameFromForm ||
      metadataName ||
      emailName ||
      "Your workspace";

    currentProfile = {
      name,
      industry: localStorage.getItem("automax_industry") || ""
    };

    $("userName").textContent = name;

    $("avatar").textContent =
      name.trim().charAt(0).toUpperCase() || "A";

    $("welcomeTitle").textContent =
      `Welcome, ${name.split(" ")[0]}.`;

    $("userIndustry").textContent =
      currentProfile.industry || "Choose your industry";

    $("industryStat").textContent =
      currentProfile.industry || "Not set";
  }

  // INDUSTRY SETUP

  function openSetup() {
    showScreen("industry");

    const saved =
      localStorage.getItem("automax_industry");

    if (saved) {
      selectIndustry(saved);
    }
  }

  function selectIndustry(industry) {
    selectedIndustry = industry;

    document.querySelectorAll(".industry-option")
      .forEach((button) => {
        button.classList.toggle(
          "selected",
          button.dataset.industry === industry
        );
      });

    $("continueSetup").disabled = !industry;
  }

  function enterDashboard() {
    localStorage.setItem(
      "automax_industry",
      selectedIndustry
    );

    if (currentProfile) {
      currentProfile.industry = selectedIndustry;
    }

    $("userIndustry").textContent = selectedIndustry;
    $("industryStat").textContent = selectedIndustry;

    showScreen("dashboard");

    renderPage("overview");
  }

  // DASHBOARD NAVIGATION

  function renderPage(page) {
    const titles = {
      overview: "Overview",
      sales: "Sales & CRM",
      finance: "Finance",
      people: "People & HR",
      operations: "Operations",
      projects: "Projects",
      reports: "Reports"
    };

    $("pageTitle").textContent =
      titles[page] || "Overview";

    document.querySelectorAll(".nav-item[data-page]")
      .forEach((button) => {
        button.classList.toggle(
          "active",
          button.dataset.page === page
        );
      });

    if (page !== "overview") {
      toast(
        `${titles[page]} module selected. Module workspace is ready to be connected.`
      );
    }
  }

  // QUICK ACTIONS

  function addActivity(title) {
    const list = $("activityList");

    const empty = list.querySelector(".empty-state");

    if (empty) {
      empty.remove();
    }

    const item = document.createElement("div");
    item.className = "activity-item";

    const symbol = document.createElement("span");
    symbol.className = "activity-symbol";
    symbol.textContent = "✦";

    const content = document.createElement("div");

    const heading = document.createElement("b");
    heading.textContent = title;

    const time = document.createElement("small");

    time.textContent =
      `Added just now · ${new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit"
      })}`;

    content.append(heading, time);

    item.append(symbol, content);

    list.prepend(item);

    $("workflowCount").textContent =
      String(
        Number($("workflowCount").textContent) + 1
      ).padStart(2, "0");
  }

  // AUTHENTICATION

  async function handleAuthSubmit(event) {
    event.preventDefault();

    const email = $("email").value.trim();
    const password = $("password").value;
    const name = $("name").value.trim();

    if (!email || !password) {
      return toast("Enter your email and password.");
    }

    if (password.length < 6) {
      return toast("Password must be at least 6 characters.");
    }

    if (authMode === "signup" && !name) {
      return toast("Please enter your name.");
    }

    const submit = $("authSubmit");

    submit.disabled = true;

    submit.textContent =
      authMode === "signup"
        ? "Creating account..."
        : "Signing in...";

    try {

      // DEMO MODE

      if (!supabaseClient) {

        if (authMode === "signup") {

          const demoUser = {
            email,
            user_metadata: {
              full_name: name
            }
          };

          displayUser(demoUser, name);

          toast("Demo account created on this device.");

        } else {

          displayUser({ email });

          toast("Signed in using Demo Mode.");
        }

        openSetup();

        return;
      }

      // SUPABASE SIGNUP

      if (authMode === "signup") {

        const { data, error } =
          await supabaseClient.auth.signUp({
            email,
            password,
            options: {
              data: {
                full_name: name
              }
            }
          });

        if (error) throw error;

        if (data.session) {

          displayUser(data.user, name);

          openSetup();

        } else {

          toast(
            "Account created. Check your email to confirm, then log in."
          );

          setAuthMode("login");

          $("email").value = email;
        }

      }

      // SUPABASE LOGIN

      else {

        const { data, error } =
          await supabaseClient.auth.signInWithPassword({
            email,
            password
          });

        if (error) throw error;

        displayUser(data.user);

        openSetup();
      }

    } catch (error) {

      console.error(
        "AutoMax authentication error:",
        error
      );

      toast(
        error.message ||
        "Unable to authenticate. Please try again."
      );

    } finally {

      submit.disabled = false;

      submit.innerHTML =
        authMode === "signup"
          ? "Create account <span>→</span>"
          : "Log in <span>→</span>";
    }
  }

  // LOGOUT

  async function logout() {

    try {

      if (supabaseClient) {
        await supabaseClient.auth.signOut();
      }

    } catch (error) {

      console.error(error);

    }

    currentUser = null;
    currentProfile = null;

    showScreen("landing");

    toast("You have been logged out.");
  }

  // EVENT LISTENERS

  function bindEvents() {

    document.querySelectorAll("[data-go]")
      .forEach((button) => {

        button.addEventListener("click", () => {

          const destination = button.dataset.go;

          if (destination === "auth") {
            goToAuth();
          } else {
            showScreen(destination);
          }

        });

      });

    $("loginTab").addEventListener(
      "click",
      () => setAuthMode("login")
    );

    $("signupTab").addEventListener(
      "click",
      () => setAuthMode("signup")
    );

    $("authForm").addEventListener(
      "submit",
      handleAuthSubmit
    );

    // DEMO ACCOUNT

    $("demoButton").addEventListener("click", () => {

      displayUser(
        {
          email: "demo@automax.local",
          user_metadata: {
            full_name: "Demo User"
          }
        },
        "Demo User"
      );

      toast("Welcome to AutoMax Demo Mode.");

      openSetup();

    });

    // INDUSTRY SELECTION

    $("industryGrid").addEventListener("click", (event) => {

      const button =
        event.target.closest(".industry-option");

      if (button) {
        selectIndustry(button.dataset.industry);
      }

    });

    $("continueSetup").addEventListener("click", () => {

      if (!selectedIndustry) {
        return toast("Choose your business sector first.");
      }

      enterDashboard();

    });

    // DASHBOARD MENU

    document.querySelectorAll(".nav-item[data-page]")
      .forEach((button) => {

        button.addEventListener("click", () => {
          renderPage(button.dataset.page);
        });

      });

    // QUICK ACTIONS

    document.querySelectorAll(".quick-action")
      .forEach((button) => {

        button.addEventListener("click", () => {

          const action = button.dataset.action;

          addActivity(action);

          toast(`${action} added to your activity.`);

        });

      });

    // LOGOUT

    $("logoutButton").addEventListener(
      "click",
      logout
    );

    // EXPLORE FEATURES

    $("exploreFeatures").addEventListener("click", () => {

      $("features").scrollIntoView({
        behavior: "smooth"
      });

    });

  }

  // INITIALIZATION

  async function initialize() {

    bindEvents();

    setAuthMode("login");

    setTimeout(() => {
      showScreen("landing");
    }, 1100);

    if (supabaseClient) {

      const { data } =
        await supabaseClient.auth.getSession();

      if (data?.session?.user) {

        displayUser(data.session.user);

        setTimeout(() => {
          openSetup();
        }, 1150);

      }

      supabaseClient.auth.onAuthStateChange(
        (_event, session) => {

          if (!session) return;

          displayUser(session.user);

        }
      );

    }

  }

  document.addEventListener(
    "DOMContentLoaded",
    initialize
  );

})();
