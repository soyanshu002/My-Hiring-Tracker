import type { AppDatabase, Profile, Project, SampleJD } from "@/types/models";

const NOW = "2026-12-09T09:30:00.000Z";

export const SEED_PROFILE: Profile = {
  id: "main",
  name: "Soyanshu Sahoo",
  email: "sahoo.soyanshu002@gmail.com",
  phone: "+91-9937241286",
  location: "Rourkela, Odisha, India",
  linkedin: "https://www.linkedin.com/in/soyanshusahoo",
  github: "https://github.com/soyanshu002",
  portfolio: "",
  education: [
    {
      id: "edu-1",
      institution: "National Institute of Technology, Rourkela, India",
      degree: "B.Tech + M.Tech (Dual Degree) in Metallurgical and Materials Engineering",
      gradeLabel: "CGPA",
      gradeValue: "7.73/10.0",
      dateRange: "Nov 2022 - Present",
      location: "Rourkela, Odisha",
    },
    {
      id: "edu-2",
      institution: "ODM Public School, Bhubaneswar, India",
      degree: "CBSE, Science (PCM)",
      gradeLabel: "Percentage",
      gradeValue: "88.6%",
      dateRange: "May 2021",
      location: "Bhubaneswar, Odisha",
    },
    {
      id: "edu-3",
      institution: "O.P Jindal Public School, Barbil, Keonjhar, India",
      degree: "CBSE Class 10",
      gradeLabel: "Percentage",
      gradeValue: "95.6%",
      dateRange: "May 2019",
      location: "Keonjhar, Odisha",
    },
  ],
  experience: [
    {
      id: "exp-1",
      organization: "PMRL Department, NIT Rourkela",
      location: "Rourkela, Odisha",
      role: "Technical Research Intern | Data Analytics, Predictive Modeling & Computer Vision",
      dateRange: "Oct 2024 - May 2026",
      subProjects: [
        {
          id: "sub-1",
          title: "Blast Furnace Erosion Analytics & Failure Prediction Model",
          techStack: "Python, SQL, Time-Series Analysis (ARIMA), Random Forest, Streamlit",
          dateRange: "July 2025 - May 2026",
          bullets: [
            "Engineered an end-to-end IoT analytics pipeline processing 6M+ spatial telemetry records (R, theta, Z) with Random Forest imputation to track refractory erosion and prevent breakouts.",
            "Implemented ARIMA (5,1,0) time-series forecasting and 2D/3D thermal isotherm modeling to predict 1150 C+ threshold breaches, estimating remaining operational lifespan.",
            "Built an interactive analytical dashboard and automated reporting suite to deliver real-time predictive maintenance insights and risk diagnostics to plant engineers.",
          ],
        },
        {
          id: "sub-2",
          title: "Multiphase Flow & Bubble Velocity Analytics using Computer Vision",
          techStack: "Python, OpenCV, SQL, Data Analytics, Zone-Wise Trend Identification",
          dateRange: "Oct 2024 - June 2025",
          bullets: [
            "Engineered a data analytics and computer vision pipeline (OpenCV, Python, SQL) to process 10,000+ data samples, performing zone-wise statistical analysis and trend identification.",
            "Achieved 80% velocity estimation accuracy, deriving quantitative operational insights projected to reduce surface defects by 20% and optimize manufacturing process controls.",
          ],
        },
      ],
    },
  ],
  leadership: [
    {
      id: "lead-1",
      role: "Secretary",
      organization: "Entrepreneurship Cell (E-Cell)",
      context: "Club Operations & Student Leadership",
      dateRange: "Aug 2024 - Aug 2025",
      bullets: [
        "Oversaw end-to-end club operations, stakeholder communications, and strategic initiatives to foster a thriving campus entrepreneurship ecosystem and mentor emerging student founders.",
      ],
    },
    {
      id: "lead-2",
      role: "Co-Convenor",
      organization: "National Entrepreneurship Summit",
      context: "College Fest",
      dateRange: "Feb 2025",
      bullets: [
        "Directed an 80+ member cross-functional team to execute a 3-day national summit for 1,000+ attendees, managing corporate sponsorships, budget allocation, and executive logistics.",
      ],
    },
  ],
  skills: [
    {
      id: "sk-1",
      category: "Programming & Databases",
      items: ["Python", "SQL (MySQL)", "C++"],
    },
    {
      id: "sk-2",
      category: "Data Analytics & ML",
      items: [
        "Pandas",
        "NumPy",
        "Scikit-learn",
        "Time Series Analysis",
        "Statistical Modeling",
        "OpenCV",
      ],
    },
    {
      id: "sk-3",
      category: "Business & Developer Tools",
      items: [
        "Excel/Google Sheets (Data Modeling)",
        "PowerBI",
        "Tableau",
        "Google Colab",
        "Jupyter Notebook",
      ],
    },
  ],
  coursework: [
    "Database Management Systems",
    "Time-Series Analysis",
    "Statistics & Probability",
    "Data Visualization",
    "Business Research Methodology",
    "Predictive Analytics",
    "Machine Learning",
  ],
  achievements: [
    {
      id: "ach-1",
      label: "Amazon ML Challenge",
      description: "Built multimodal regression pipeline for 75k+ e-commerce product listings optimizing SMAPE.",
      year: "2025",
    },
  ],
  certifications: [
    {
      id: "cert-1",
      name: "Supervised Machine Learning",
      issuer: "Stanford University (Coursera)",
      date: "Jan 2024",
      url: "",
    },
    {
      id: "cert-2",
      name: "Advanced Learning Algorithms",
      issuer: "Stanford University (Coursera)",
      date: "May 2024",
      url: "",
    },
  ],
  preferredTemplate: "template_1",
  onboardingCompleted: true,
  updatedAt: NOW,
};

export const SEED_PROJECTS: Project[] = [
  {
    id: "proj-blast-furnace",
    order: 0,
    title: "Blast Furnace Erosion Analytics & Failure Prediction Model",
    category: "Predictive Maintenance & IoT Analytics",
    summary:
      "End-to-end IoT telemetry pipeline processing 6M+ sensor records with ARIMA forecasting and Streamlit diagnostics.",
    problem:
      "Industrial blast furnaces suffer unscheduled refractory breakouts when internal thermal erosion crosses 1150 C thresholds undetected.",
    myRole: "Technical Research Intern (Sole analytics & modeling developer)",
    tools: [
      "Python",
      "SQL",
      "Time-Series Analysis (ARIMA)",
      "Random Forest",
      "Streamlit",
      "Pandas",
      "Scikit-learn",
    ],
    duration: "July 2025 - May 2026",
    results:
      "Processed 6M+ spatial telemetry records (R, theta, Z), forecasted 1150 C+ thermal breaches, and delivered real-time remaining-lifespan diagnostics to plant engineers.",
    links: [],
    bullets: {
      technical: [
        "Engineered an end-to-end IoT analytics pipeline processing 6M+ spatial telemetry records (R, theta, Z) with Random Forest imputation to track refractory erosion and prevent breakouts.",
        "Implemented ARIMA (5,1,0) time-series forecasting and 2D/3D thermal isotherm modeling to predict 1150 C+ threshold breaches, estimating remaining operational lifespan.",
        "Built an interactive Streamlit analytical dashboard and automated reporting suite to deliver real-time predictive maintenance insights and risk diagnostics.",
      ],
      impact: [
        "Prevented unplanned blast furnace downtime risk by transforming 6M+ raw telemetry rows into actionable remaining-lifespan forecasts for plant engineers.",
        "Automated multi-zone thermal breach detection (1150 C+ threshold) via ARIMA (5,1,0) and 2D/3D isotherm modeling, replacing manual inspection cycles.",
        "Delivered an interactive Streamlit risk diagnostics suite enabling faster maintenance scheduling and operational visibility.",
      ],
      short: [
        "Processed 6M+ IoT telemetry records using Random Forest imputation and ARIMA (5,1,0) to forecast 1150 C+ thermal breaches.",
        "Built a real-time Streamlit predictive maintenance dashboard with 2D/3D thermal isotherm diagnostics.",
      ],
    },
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: "proj-financial-forecasting",
    order: 1,
    title: "Advanced Financial Analytics & Stock Forecasting Engine",
    category: "Applied Data Analytics",
    summary:
      "Automated financial ETL, SQL schema, LangChain GenAI agents, and LSTM/Random Forest 5-day forecasting app.",
    problem:
      "Retail analysts lack unified pipelines combining financial KPIs, macroeconomic indicators, and real-time news sentiment for short-horizon backtesting.",
    myRole: "Creator & Lead Developer",
    tools: [
      "Python",
      "SQL",
      "LangChain",
      "Web Scraping",
      "LSTM",
      "Random Forest",
      "Financial KPIs",
    ],
    duration: "2025",
    results:
      "Deployed live web application with automated ETL into SQL schemas and 5-day recursive forecasting evaluated via MSE, MAE, and R2 backtesting.",
    links: [
      {
        label: "Live App",
        url: "https://sentiscrapper-financial-model.vercel.app/",
      },
    ],
    bullets: {
      technical: [
        "Engineered an automated ETL pipeline via web scraping to extract and structure key financial KPIs, macroeconomic indicators, and news sentiment into SQL relational schemas for analytics.",
        "Deployed GenAI agents (LangChain) and time-series models (LSTM/Random Forest) for 5-day recursive forecasting, evaluated via backtesting metrics (MSE, MAE, R2).",
      ],
      impact: [
        "Automated multi-source financial KPI and news sentiment ingestion into structured SQL schemas, eliminating manual data collection.",
        "Delivered 5-day recursive market forecasts backed by LangChain sentiment agents and rigorous MSE/MAE/R2 backtesting.",
      ],
      short: [
        "Built automated financial ETL scraping KPIs, macro data, and sentiment into SQL schemas.",
        "Combined LangChain agents with LSTM/Random Forest for 5-day recursive forecasting evaluated on MSE, MAE, and R2.",
      ],
    },
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: "proj-price-optimization",
    order: 2,
    title: "Multimodal Product Price Optimization & Analytics",
    category: "Predictive Pricing Analytics",
    summary:
      "NLP and statistical pricing regression pipeline across 75k+ e-commerce product listings optimizing SMAPE.",
    problem:
      "Marketplace sellers struggle to price diverse SKUs consistently from noisy text titles, descriptions, and sparse catalog metadata.",
    myRole: "ML & Data Analytics Developer",
    tools: [
      "Python",
      "SQL",
      "Natural Language Processing",
      "TF-IDF",
      "Truncated SVD",
      "Feature Engineering",
      "Scikit-learn",
    ],
    duration: "2025",
    results:
      "Validated 75k+ e-commerce listings and optimized cross-validated regression models on SMAPE for automated category-wide pricing.",
    links: [
      {
        label: "GitHub",
        url: "https://github.com/soyanshu002/Amazon-ML-Challenge",
      },
    ],
    bullets: {
      technical: [
        "Processed and validated 75k+ e-commerce product listings, engineering semantic features via TF-IDF, Truncated SVD, and statistical normalization for pricing analysis.",
        "Optimized a regression model using cross-validation and SMAPE metric optimization to deliver automated, high-accuracy price recommendations across product categories.",
      ],
      impact: [
        "Scaled automated price recommendation workflows across 75k+ e-commerce listings using NLP semantic embeddings and normalization.",
        "Improved pricing consistency across heterogeneous product categories through k-fold cross-validation and SMAPE-driven tuning.",
      ],
      short: [
        "Validated 75k+ e-commerce listings and engineered TF-IDF + Truncated SVD semantic pricing features.",
        "Tuned cross-validated regression models optimizing SMAPE across product categories.",
      ],
    },
    createdAt: NOW,
    updatedAt: NOW,
  },
  {
    id: "proj-bubble-cv",
    order: 3,
    title: "Multiphase Flow & Bubble Velocity Analytics using Computer Vision",
    category: "Computer Vision & Statistical Analytics",
    summary:
      "OpenCV + SQL computer vision pipeline analyzing 10,000+ flow samples at 80% velocity estimation accuracy.",
    problem:
      "Manual frame-by-frame inspection of multiphase industrial fluid videos fails to detect zone-wise flow anomalies linked to surface defects.",
    myRole: "Technical Research Intern",
    tools: [
      "Python",
      "OpenCV",
      "SQL",
      "Data Analytics",
      "Statistical Analysis",
    ],
    duration: "Oct 2024 - June 2025",
    results:
      "Processed 10,000+ samples, achieved 80% velocity estimation accuracy, and derived process insights projected to cut surface defects by 20%.",
    links: [],
    bullets: {
      technical: [
        "Engineered a data analytics and computer vision pipeline (OpenCV, Python, SQL) to process 10,000+ data samples, performing zone-wise statistical analysis and trend identification.",
        "Tracked multiphase bubble trajectories across spatial zones using OpenCV contour segmentation and SQL trend aggregation.",
      ],
      impact: [
        "Achieved 80% velocity estimation accuracy across 10,000+ samples, deriving quantitative insights projected to reduce surface defects by 20%.",
        "Enabled data-driven manufacturing process control through automated zone-wise velocity trend reporting.",
      ],
      short: [
        "Built an OpenCV, Python, and SQL pipeline processing 10,000+ multiphase flow samples.",
        "Achieved 80% velocity estimation accuracy with insights projected to reduce surface defects by 20%.",
      ],
    },
    createdAt: NOW,
    updatedAt: NOW,
  },
];

export const SEED_SAMPLE_JDS: SampleJD[] = [
  {
    id: "sample-jd-1",
    company: "Razorpay",
    role: "Data Analyst Intern",
    source: "LinkedIn",
    location: "Bengaluru (Hybrid)",
    jdUrl: "https://www.linkedin.com/jobs/view/sample-razorpay-da",
    jdText: `About the Role:
We are looking for a Data Analyst Intern to join our FinTech Risk & Merchant Analytics team in Bengaluru.

Responsibilities:
- Write complex SQL queries and Python scripts to analyze large transactional datasets (millions of rows).
- Build automated ETL workflows, KPI dashboards in Tableau or PowerBI, and anomaly detection reports.
- Perform statistical modeling, time-series forecasting, and A/B test analysis to improve payment success rates.
- Collaborate with product managers and engineers to communicate data-driven insights.

Requirements:
- Pursuing B.Tech/M.Tech or quantitative degree (2026/2027 batch).
- Strong proficiency in SQL (MySQL/PostgreSQL) and Python (Pandas, NumPy, Scikit-learn).
- Experience with data visualization tools (PowerBI, Tableau, or Streamlit) and Excel.
- Knowledge of statistics, probability, and time-series forecasting.

Nice to Have:
- Experience with NLP, financial KPIs, or building end-to-end analytics dashboards.
- Exposure to cloud data warehouses (BigQuery/Snowflake) or dbt.`,
  },
  {
    id: "sample-jd-2",
    company: "Flipkart",
    role: "Applied ML & Data Science Intern",
    source: "Internshala",
    location: "Bengaluru / Remote",
    jdUrl: "https://internshala.com/internship/detail/sample-flipkart-ml",
    jdText: `Role Overview:
Join Flipkart's Pricing & Catalog Intelligence team as an Applied ML & Data Science Intern.

What You'll Do:
- Build and evaluate regression and classification models on large-scale e-commerce catalog datasets.
- Engineer features from structured attributes and unstructured product text using NLP (TF-IDF, embeddings, LLMs).
- Run cross-validation experiments and optimize business error metrics such as SMAPE, MAE, and RMSE.
- Deploy lightweight prototypes or interactive evaluation tools in Python.

Must-Have Skills:
- Python, Scikit-learn, Pandas, NumPy, SQL.
- Strong foundation in Machine Learning, Feature Engineering, and Statistical Modeling.
- Hands-on experience with NLP or Time-Series Forecasting projects.

Good to Have:
- PyTorch/TensorFlow, LangChain, Docker, or AWS/GCP basics.`,
  },
];

export const INITIAL_DATABASE: AppDatabase = {
  profile: SEED_PROFILE,
  projects: SEED_PROJECTS,
  applications: [],
  jdAnalyses: [],
  resumeVersions: [],
  sampleJds: SEED_SAMPLE_JDS,
};

export function createEmptyDatabase(
  email = "",
  displayName = ""
): AppDatabase {
  const now = new Date().toISOString();
  return {
    profile: {
      id: "main",
      name: displayName || "Student",
      email: email || "student@example.com",
      phone: "",
      location: "",
      linkedin: "",
      github: "",
      portfolio: "",
      education: [],
      experience: [],
      leadership: [],
      skills: [],
      coursework: [],
      achievements: [],
      certifications: [],
      preferredTemplate: "template_1",
      onboardingCompleted: false,
      updatedAt: now,
    },
    projects: [],
    applications: [],
    jdAnalyses: [],
    resumeVersions: [],
    sampleJds: SEED_SAMPLE_JDS,
  };
}
