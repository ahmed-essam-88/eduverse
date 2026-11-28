import crypto from "node:crypto";
import { q, q1, closeDb, dialect } from "../src/lib/db";
import { hashPassword } from "../src/lib/auth";

const now = () => new Date().toISOString();

async function upsertUser(input: { email: string; name: string; role: string; password: string; headline?: string; bio?: string; planId?: string | null; verified?: boolean }) {
  const existing = await q1<{ id: string }>("SELECT id FROM users WHERE email = ?", [input.email]);
  if (existing) return existing.id;
  const id = crypto.randomUUID();
  await q("INSERT INTO users (id, email, password_hash, name, role, status, email_verified, plan_id, headline, bio, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)", [
    id,
    input.email,
    await hashPassword(input.password),
    input.name,
    input.role,
    "active",
    input.verified === false ? 0 : 1,
    input.planId ?? null,
    input.headline ?? null,
    input.bio ?? null,
    now(),
    now()
  ]);
  return id;
}

async function seed() {
  const password = process.env.SEED_PASSWORD || "Eduverse#2026";

  const freePlan = crypto.randomUUID();
  const proPlan = crypto.randomUUID();
  const institutionPlan = crypto.randomUUID();
  const planCount = await q1<{ n: number }>("SELECT COUNT(*) AS n FROM plans");
  if (!Number(planCount?.n)) {
    await q("INSERT INTO plans (id, name, slug, price_cents, currency, interval, features, ai_quota, active, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)", [
      freePlan, "Free", "free", 0, "USD", "month", JSON.stringify(["Access free courses", "AI assistant: 25 messages/day", "Certificates on completion"]), 25, 1, now()
    ]);
    await q("INSERT INTO plans (id, name, slug, price_cents, currency, interval, features, ai_quota, active, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)", [
      proPlan, "Pro Learner", "pro", 900, "USD", "month", JSON.stringify(["All courses", "AI assistant: 500 messages/day", "Priority grading", "Verified certificates"]), 500, 1, now()
    ]);
    await q("INSERT INTO plans (id, name, slug, price_cents, currency, interval, features, ai_quota, active, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)", [
      institutionPlan, "Institution", "institution", 4900, "USD", "month", JSON.stringify(["Unlimited instructors", "Institution dashboard", "AI assistant: 5000 messages/day", "Custom categories"]), 5000, 1, now()
    ]);
  }
  const freePlanId = (await q1<{ id: string }>("SELECT id FROM plans WHERE slug = 'free'"))?.id ?? freePlan;

  const institutionId = crypto.randomUUID();
  const instCount = await q1<{ n: number }>("SELECT COUNT(*) AS n FROM institutions");
  if (!Number(instCount?.n)) {
    await q("INSERT INTO institutions (id, name, domain, created_at) VALUES (?,?,?,?)", [institutionId, "Nile Valley University", "nvu.edu.eg", now()]);
  }

  const adminId = await upsertUser({ email: process.env.ADMIN_EMAIL || "admin@eduverse.local", name: "Platform Admin", role: "super_admin", password, headline: "EDUVERSE platform administrator" });
  const instructorId = await upsertUser({ email: "sara@eduverse.local", name: "Dr. Sara Hassan", role: "instructor", password, headline: "Machine learning lecturer", bio: "Teaches applied machine learning and data science. Ten years of industry practice.", planId: freePlanId });
  const instructor2Id = await upsertUser({ email: "omar@eduverse.local", name: "Omar Khaled", role: "instructor", password, headline: "Full-stack engineer and instructor", planId: freePlanId });
  await upsertUser({ email: "student@eduverse.local", name: "Mariam Adel", role: "student", password, headline: "Computer science student", planId: freePlanId });
  await upsertUser({ email: "student2@eduverse.local", name: "Youssef Tarek", role: "student", password, planId: freePlanId });
  await upsertUser({ email: "dean@eduverse.local", name: "Dean Nadia Farouk", role: "institution_admin", password, headline: "Dean of engineering", planId: institutionPlan });
  await upsertUser({ email: process.env.OWNER_EMAIL || "hmada12hoka@gmail.com", name: "Ahmed Essam", role: "super_admin", password, headline: "Platform owner" });

  const catCount = await q1<{ n: number }>("SELECT COUNT(*) AS n FROM categories");
  const categories: Record<string, string> = {};
  if (!Number(catCount?.n)) {
    const list = [
      ["Data & AI", "data-ai", "brain"],
      ["Programming", "programming", "code"],
      ["Business", "business", "briefcase"],
      ["Design", "design", "palette"],
      ["Languages", "languages", "languages"]
    ];
    for (const [name, slug, icon] of list) {
      const id = crypto.randomUUID();
      categories[slug] = id;
      await q("INSERT INTO categories (id, name, slug, icon, created_at) VALUES (?,?,?,?,?)", [id, name, slug, icon, now()]);
    }
  } else {
    const rows = await q<{ id: string; slug: string }>("SELECT id, slug FROM categories");
    rows.forEach((r) => (categories[r.slug] = r.id));
  }

  const courseCount = await q1<{ n: number }>("SELECT COUNT(*) AS n FROM courses");
  if (Number(courseCount?.n)) {
    console.log("Courses already seeded, skipping content.");
    await closeDb();
    return;
  }

  type LessonSeed = { title: string; content: string; duration: number; preview?: boolean };
  type SectionSeed = { title: string; lessons: LessonSeed[] };
  type QuizSeed = { title: string; description: string; pass: number; questions: Array<{ type: string; prompt: string; options?: string[]; answer: string; explanation: string; points?: number }> };

  const courses: Array<{
    title: string; subtitle: string; description: string; category: string; instructor: string; level: string;
    outcomes: string[]; requirements: string; sections: SectionSeed[]; quizzes: QuizSeed[];
    assignment: { title: string; description: string; maxPoints: number };
  }> = [
    {
      title: "Foundations of Machine Learning",
      subtitle: "From data to models: the ideas behind modern ML",
      description: "A practical introduction to supervised and unsupervised learning. You will build intuition for how models learn from data, how to evaluate them honestly, and how to avoid the mistakes that make results look better than they are.",
      category: "data-ai",
      instructor: instructorId,
      level: "beginner",
      outcomes: ["Explain the difference between supervised and unsupervised learning", "Train and evaluate a baseline model", "Diagnose overfitting and data leakage", "Read a confusion matrix and choose a metric"],
      requirements: "Basic Python and secondary-school algebra.",
      sections: [
        {
          title: "What learning from data means",
          lessons: [
            {
              title: "Supervised vs unsupervised learning",
              duration: 12,
              preview: true,
              content: "Supervised learning uses labelled examples: each input comes with the answer we want to predict. A model learns a mapping from input to label. If the label is a category the task is classification; if it is a number the task is regression.\n\nUnsupervised learning works without labels. Clustering groups similar examples, and dimensionality reduction compresses data while keeping its structure. Recommenders often combine both: unsupervised embeddings plus a supervised ranking model.\n\nThe practical question is not which algorithm is fashionable but what data you have. No labels means you cannot train a supervised classifier, but you can still find structure, detect anomalies, and build features that a later supervised model will use."
            },
            {
              title: "Features, labels and the training loop",
              duration: 14,
              content: "A feature is a measurable property of an example. A label is the target. The training loop is simple: make a prediction, measure the error with a loss function, compute the gradient of the loss with respect to the parameters, and take a small step that reduces the error. Repeat.\n\nThree things decide whether this works: the features must carry information about the label, the model must be expressive enough to represent the pattern, and the optimiser must find good parameters. When a model performs badly, check those three in order before changing the algorithm.\n\nAlways keep a held-out validation set that the training loop never sees. Otherwise you are measuring memorisation, not learning."
            },
            {
              title: "Overfitting, underfitting and the bias-variance trade-off",
              duration: 15,
              content: "Underfitting means the model is too simple: it does badly on both training and validation data. Overfitting means it memorises the training set: excellent training score, poor validation score. The gap between the two scores is the most useful diagnostic you have.\n\nBias is error from wrong assumptions. Variance is error from sensitivity to noise. More capacity lowers bias and raises variance. Regularisation, more data, and simpler features trade variance back down.\n\nPractical remedies for overfitting: collect more data, augment it, reduce features, add L2 regularisation, use dropout for neural networks, and stop training when validation loss starts rising (early stopping)."
            },
            {
              title: "Data leakage: the silent failure",
              duration: 11,
              content: "Data leakage happens when information from the target or from the future leaks into training features. A churn model that uses 'account closed date' will look perfect and be useless. A normalisation step fitted on the whole dataset before splitting leaks validation statistics into training.\n\nThe rule: split first, fit every preprocessing step on the training split only, then apply it to validation and test data. For time series, split by time, never at random.\n\nIf a model's score looks too good, suspect leakage before celebrating. Check each feature for when it becomes available in the real world."
            }
          ]
        },
        {
          title: "Evaluating models honestly",
          lessons: [
            {
              title: "Accuracy is not enough",
              duration: 13,
              content: "Accuracy hides class imbalance. If 98% of transactions are legitimate, a model that always says 'legitimate' is 98% accurate and completely useless. Precision asks: of the items we flagged, how many were real? Recall asks: of the real items, how many did we catch? F1 balances the two.\n\nChoose the metric from the cost of mistakes. For spam filtering a false positive is annoying but a false negative is worse, so optimise recall with acceptable precision. For medical screening the same logic applies, with a much higher cost.\n\nReport a confusion matrix alongside any headline metric, and state the class balance."
            },
            {
              title: "Confusion matrices and threshold choice",
              duration: 12,
              content: "A classifier usually outputs a probability, not a decision. The threshold converts probability into a label. Moving the threshold changes the trade-off between precision and recall without retraining the model.\n\nThe confusion matrix has four cells: true positives, false positives, true negatives, false negatives. Every metric is a ratio of these cells. Once you can read the matrix, metric choices stop being mysterious.\n\nPlot the precision-recall curve and pick the threshold that matches the business cost, then document it. The ROC curve is useful when classes are balanced; with heavy imbalance, precision-recall is more informative."
            }
          ]
        }
      ],
      quizzes: [
        {
          title: "ML foundations check",
          description: "Ten minutes, five questions. You need 70% to pass.",
          pass: 70,
          questions: [
            { type: "mcq", prompt: "Which task is supervised learning?", options: ["Clustering customers by behaviour", "Predicting house prices from features", "Reducing dimensions with PCA", "Detecting anomalies without labels"], answer: "Predicting house prices from features", explanation: "A price is a label, so predicting it is supervised regression.", points: 1 },
            { type: "mcq", prompt: "A model scores 99% on training data and 61% on validation data. What is happening?", options: ["Underfitting", "Overfitting", "Data leakage", "Class imbalance"], answer: "Overfitting", explanation: "The large gap between training and validation performance is the classic overfitting signature.", points: 1 },
            { type: "true_false", prompt: "You should fit normalisation statistics on the full dataset before splitting into train and validation.", options: ["true", "false"], answer: "false", explanation: "That leaks validation information into training. Fit preprocessing on the training split only.", points: 1 },
            { type: "mcq", prompt: "Of 100 flagged transactions, 40 are fraudulent. Which metric is 0.4?", options: ["Recall", "Precision", "Accuracy", "F1"], answer: "Precision", explanation: "Precision is true positives divided by predicted positives: 40/100.", points: 1 },
            { type: "short_answer", prompt: "In one or two sentences, explain why accuracy can be misleading on an imbalanced dataset.", answer: "Because a model that always predicts the majority class can score very high accuracy while never detecting the minority class that usually matters.", explanation: "A useful answer mentions the majority-class baseline and the failure to detect the minority class.", points: 2 }
          ]
        }
      ],
      assignment: { title: "Evaluate a baseline classifier", description: "Pick a small public dataset, train a baseline classifier, and report a confusion matrix with precision and recall. Explain one thing you would change to reduce false negatives. Submit as text or a PDF.", maxPoints: 100 }
    },
    {
      title: "Modern Web Development with Next.js",
      subtitle: "Build real full-stack applications",
      description: "Learn the App Router, server components, data loading, authentication and deployment by building a working application. Every lesson ends with code you can run.",
      category: "programming",
      instructor: instructor2Id,
      level: "intermediate",
      outcomes: ["Structure a Next.js App Router project", "Choose between server and client components", "Protect routes with sessions", "Design a portable SQL schema"],
      requirements: "Comfortable with JavaScript and basic HTML/CSS.",
      sections: [
        {
          title: "Rendering model",
          lessons: [
            {
              title: "Server components by default",
              duration: 12,
              preview: true,
              content: "In the App Router every component is a server component unless it declares 'use client'. Server components run on the server, can read the database directly, and never ship their code to the browser. That makes them the right default for pages and layouts.\n\nClient components are for interactivity: state, effects, event handlers, browser APIs. Keep them small and push them to the leaves of the tree. A common mistake is marking a whole page as a client component and losing server-side data access.\n\nThe boundary matters for security too. Secrets stay in server components and route handlers. Anything imported by a client component is public."
            },
            {
              title: "Data loading and caching",
              duration: 14,
              content: "Server components can be async and await data directly. That removes the client-side fetch waterfall for initial renders. For user-specific data, mark the route dynamic so the framework does not cache a personalised page for everyone.\n\nNext.js caches aggressively. If a page reads cookies or headers it becomes dynamic automatically. Explicitly exporting dynamic = 'force-dynamic' is a clear, honest way to say 'this page must be rendered per request'.\n\nMutations belong in server actions or route handlers. After a mutation, revalidate the affected paths so the UI reflects the new state."
            },
            {
              title: "Route handlers and a documented API",
              duration: 13,
              content: "A route handler is a function exported from app/api/.../route.ts. It receives a Request and returns a Response. Use them for endpoints that other clients call: mobile apps, integrations, webhooks.\n\nValidate every input with a schema library. Return consistent JSON errors with an HTTP status that matches reality: 400 for invalid input, 401 unauthenticated, 403 forbidden, 404 missing, 429 rate limited.\n\nNever trust a client-supplied user id. Read the session on the server and derive identity from it."
            }
          ]
        },
        {
          title: "Security and data",
          lessons: [
            {
              title: "Sessions, cookies and password storage",
              duration: 15,
              content: "Store passwords only as slow hashes: bcrypt, scrypt or Argon2id. Never encrypt them reversibly, and never log them.\n\nA session is a random token stored in an HTTP-only, SameSite=Lax cookie. The server keeps a hash of the token so a database leak does not hand over live sessions. Expire sessions and delete them on logout.\n\nFor state-changing requests, check the Origin header or use a CSRF token. Cookies are sent automatically, so authorisation must be verified on every request."
            },
            {
              title: "Schema design that survives",
              duration: 12,
              content: "Start from the questions the product must answer, then design tables that answer them without scanning everything. Every foreign key gets an index. Every unique rule is a database constraint, not only an application check.\n\nStore timestamps in UTC ISO-8601. Use text ids (UUIDs) so records can be created on any node and merged later. Keep money in integer minor units; floating point currency is a bug.\n\nWrite migrations as versioned SQL files and run them in order. The schema is part of the product, not an afterthought."
            },
            {
              title: "Access control that holds",
              duration: 11,
              content: "Role checks alone are not enough. A student is a student, but not every student may read every submission. Authorisation is a question about a specific record: does this user own it, teach the course it belongs to, or administer the platform?\n\nWrite one function per rule and call it from every path that touches the record: pages, route handlers, server actions. A missing check on one endpoint is a data breach.\n\nLog sensitive actions in an audit table: who did what, to which record, when."
            }
          ]
        }
      ],
      quizzes: [
        {
          title: "Next.js fundamentals",
          description: "Five questions, 70% to pass.",
          pass: 70,
          questions: [
            { type: "mcq", prompt: "Which component type can read the database directly without exposing code to the browser?", options: ["Client component", "Server component", "Both equally", "Neither"], answer: "Server component", explanation: "Server components run only on the server, so database access stays private.", points: 1 },
            { type: "true_false", prompt: "An HTTP-only cookie can be read by JavaScript running on the page.", options: ["true", "false"], answer: "false", explanation: "HTTP-only cookies are not accessible from JavaScript, which limits XSS damage.", points: 1 },
            { type: "mcq", prompt: "Where should secrets such as API keys live?", options: ["In client components", "In environment variables read on the server", "In a public config file", "In the HTML meta tags"], answer: "In environment variables read on the server", explanation: "Anything shipped to the browser is public.", points: 1 },
            { type: "mcq", prompt: "What is the right status code for invalid request input?", options: ["200", "400", "500", "302"], answer: "400", explanation: "400 Bad Request communicates a client-side input error.", points: 1 },
            { type: "short_answer", prompt: "Why should a session token be stored hashed in the database?", answer: "So that a database leak does not give an attacker usable session tokens.", explanation: "Look for the idea that the raw token never persists server-side.", points: 2 }
          ]
        }
      ],
      assignment: { title: "Protect a route", description: "Describe how you would protect a course page so only enrolled students can open it, including the exact checks and where they run. Submit as text.", maxPoints: 100 }
    },
    {
      title: "Data Analysis with Python",
      subtitle: "Turn raw data into decisions",
      description: "Cleaning, exploring and communicating data with pandas. Includes a real analysis workflow from messy CSV to a decision-ready summary.",
      category: "data-ai",
      instructor: instructorId,
      level: "beginner",
      outcomes: ["Clean a messy dataset reproducibly", "Compute and interpret summary statistics", "Build clear charts", "Write an analysis that answers a business question"],
      requirements: "Basic Python syntax.",
      sections: [
        {
          title: "From raw data to a trustworthy table",
          lessons: [
            {
              title: "Loading and inspecting data",
              duration: 10,
              content: "Start every analysis by looking at the data: shape, column types, missing values, duplicated rows, and a sample of real values. pandas gives you head(), info(), describe() and isna().sum() for exactly this.\n\nNever trust column types. A numeric column read as text usually means a stray character. Dates are the most common source of quiet errors: parse them explicitly and check the range.\n\nWrite down what you find. The first five minutes of inspection prevent most of the wrong conclusions later."
            },
            {
              title: "Cleaning without destroying evidence",
              duration: 13,
              content: "Cleaning should be reproducible and reversible. Keep the raw file untouched, write a script that transforms it, and log how many rows each step removed.\n\nHandle missing data deliberately: drop rows only when the missingness is random and rare, impute when you can justify it, and add a flag column when missingness itself is informative.\n\nOutliers deserve investigation, not automatic deletion. A value of 999999 in an age column is a data entry error; a genuinely large purchase is not."
            },
            {
              title: "Summaries that answer a question",
              duration: 12,
              content: "A statistic is only useful if it answers a decision. Before computing anything, write the question in one sentence, then choose the statistic that answers it.\n\nGroup-by with aggregation is the workhorse: revenue per month, error rate per region, average time to resolution per team. Always include the denominator, and prefer rates over raw counts when groups differ in size.\n\nCommunicate uncertainty. A mean without a spread, or a percentage without a sample size, invites overconfident decisions."
            }
          ]
        }
      ],
      quizzes: [
        {
          title: "Data analysis basics",
          description: "Four questions, 70% to pass.",
          pass: 70,
          questions: [
            { type: "mcq", prompt: "Which pandas call shows column types and non-null counts?", options: ["head()", "info()", "describe()", "tail()"], answer: "info()", explanation: "info() prints dtypes, non-null counts and memory usage.", points: 1 },
            { type: "true_false", prompt: "Deleting rows with missing values is always the correct first step.", options: ["true", "false"], answer: "false", explanation: "Dropping can bias the analysis; the treatment depends on why data is missing.", points: 1 },
            { type: "mcq", prompt: "Which comparison is safest when group sizes differ?", options: ["Raw counts", "Rates or percentages", "Totals", "Maximum values"], answer: "Rates or percentages", explanation: "Rates normalise for group size so comparisons are fair.", points: 1 },
            { type: "short_answer", prompt: "Why keep the raw dataset unchanged and transform it with a script?", answer: "So the analysis is reproducible and every cleaning decision can be reviewed or reversed.", explanation: "Look for reproducibility and auditability.", points: 2 }
          ]
        }
      ],
      assignment: { title: "Clean and summarise a dataset", description: "Take a public CSV with missing values. Write a short report: what you inspected, what you cleaned and why, and one chart that answers a specific question. Submit as text or PDF.", maxPoints: 100 }
    }
  ];

  for (const c of courses) {
    const courseId = crypto.randomUUID();
    const slug = c.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const duration = c.sections.reduce((sum, s) => sum + s.lessons.reduce((a, l) => a + l.duration, 0), 0);
    await q(
      `INSERT INTO courses (id, slug, title, subtitle, description, category_id, instructor_id, institution_id, level, language, status, price_cents, currency, outcomes, requirements, duration_minutes, created_at, updated_at, published_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [courseId, slug, c.title, c.subtitle, c.description, categories[c.category] ?? null, c.instructor, institutionId, c.level, "en", "published", 0, "USD", JSON.stringify(c.outcomes), c.requirements, duration, now(), now(), now()]
    );
    let lessonPos = 0;
    for (let si = 0; si < c.sections.length; si++) {
      const section = c.sections[si];
      const sectionId = crypto.randomUUID();
      await q("INSERT INTO sections (id, course_id, title, position) VALUES (?,?,?,?)", [sectionId, courseId, section.title, si]);
      for (const lesson of section.lessons) {
        lessonPos += 1;
        await q(
          "INSERT INTO lessons (id, course_id, section_id, title, content, duration_minutes, position, is_preview, created_at) VALUES (?,?,?,?,?,?,?,?,?)",
          [crypto.randomUUID(), courseId, sectionId, lesson.title, lesson.content, lesson.duration, lessonPos, lesson.preview ? 1 : 0, now()]
        );
      }
    }
    for (const quiz of c.quizzes) {
      const quizId = crypto.randomUUID();
      await q("INSERT INTO quizzes (id, course_id, title, description, time_limit_minutes, pass_score, max_attempts, shuffle, status, created_by, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)", [
        quizId, courseId, quiz.title, quiz.description, 15, quiz.pass, 3, 1, "published", c.instructor, now()
      ]);
      let pos = 0;
      for (const question of quiz.questions) {
        pos += 1;
        await q("INSERT INTO questions (id, quiz_id, type, prompt, options, correct_answer, points, explanation, position, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)", [
          crypto.randomUUID(), quizId, question.type, question.prompt, JSON.stringify(question.options ?? (question.type === "true_false" ? ["true", "false"] : [])), question.answer, question.points ?? 1, question.explanation, pos, now()
        ]);
      }
    }
    await q("INSERT INTO assignments (id, course_id, title, description, due_at, max_points, allow_file, created_by, created_at) VALUES (?,?,?,?,?,?,?,?,?)", [
      crypto.randomUUID(), courseId, c.assignment.title, c.assignment.description, new Date(Date.now() + 14 * 86400_000).toISOString(), c.assignment.maxPoints, 1, c.instructor, now()
    ]);
    await q("INSERT INTO announcements (id, course_id, author_id, title, body, created_at) VALUES (?,?,?,?,?,?)", [
      crypto.randomUUID(), courseId, c.instructor, "Welcome to the course", `Start with the first lesson and introduce yourself. The quiz unlocks after you finish all lessons in the first section.`, now()
    ]);
  }

  const settings: Array<[string, string]> = [
    ["site.name", "EDUVERSE"],
    ["site.tagline", "Learn with an AI tutor that stays grounded in your course"],
    ["payments.instructions", "Bank transfer to the account configured by the platform owner. Include the payment reference in the transfer note, then submit the reference for verification."],
    ["payments.bank_name", ""],
    ["payments.account_name", ""],
    ["payments.account_number", ""],
    ["ai.enabled", "true"],
    ["certificates.base_url", process.env.APP_URL || "http://localhost:3000"]
  ];
  for (const [key, value] of settings) {
    await q("INSERT INTO settings (key, value) SELECT ?, ? WHERE NOT EXISTS (SELECT 1 FROM settings WHERE key = ?)", [key, value, key]);
  }

  console.log(`Seed complete (${dialect()}).`);
  console.log("Accounts (password: " + password + "):");
  console.log("  super admin  admin@eduverse.local");
  console.log("  instructor   sara@eduverse.local");
  console.log("  instructor   omar@eduverse.local");
  console.log("  student      student@eduverse.local");
  console.log("  student      student2@eduverse.local");
  console.log("  institution  dean@eduverse.local");
  console.log("  owner        " + (process.env.OWNER_EMAIL || "hmada12hoka@gmail.com"));
  await closeDb();
}

seed().catch(async (err) => {
  console.error("Seed failed:", err);
  await closeDb();
  process.exit(1);
});
