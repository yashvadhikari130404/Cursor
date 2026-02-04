import { GoogleGenAI, Type } from "@google/genai";
import { exec } from "child_process";
import util from "util";
import readlineSync from "readline-sync";
import "dotenv/config";
import os from "os";

const platform = os.platform(); // win32, linux, darwin
const execute = util.promisify(exec);

/* -------------------- Gemini Client -------------------- */
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

/* -------------------- Tool Executor -------------------- */
async function executeCommand({ command }) {
  console.log("\n🛠 Executing:", command);

  try {
    const { stdout, stderr } = await execute(command, { shell: "bash" });

    if (stderr && stderr.trim()) {
      return `ERROR: ${stderr}`;
    }

    return `SUCCESS: ${stdout || "done"}`;
  } catch (err) {
    return `ERROR: ${err.message}`;
  }
}

/* -------------------- Tool Definition -------------------- */
const commandExecutor = {
  name: "executeCommand",
  description:
    "Executes SAFE bash shell commands (Git Bash compatible only). Used to create/write frontend website files.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      command: {
        type: Type.STRING,
        description:
          "A single bash-compatible shell command (mkdir, touch, cat <<EOF > file, etc.)",
      },
    },
    required: ["command"],
  },
};

/* -------------------- Agent Memory -------------------- */
const History = [];

/* -------------------- Agent Loop -------------------- */
async function buildWebsite() {
  while (true) {
    const result = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: History,
      config: {
        systemInstruction: `
You are an autonomous WEBSITE BUILDER AGENT.

IMPORTANT RULES (MUST FOLLOW):
- Use ONLY bash-compatible commands (Git Bash).
- DO NOT use PowerShell commands (Set-Content, New-Item, etc).
- Use cat << 'EOF' > file for writing files.
- Call the executeCommand tool for EVERY step.
- DO NOT explain anything in text until the website is fully built.
- After finishing HTML, CSS, and JS, respond with exactly: DONE

Your Steps:
1. Create project folder
2. Create index.html, style.css, script.js
3. Write FULL HTML
4. Write FULL CSS
5. Write FULL JavaScript
6. When everything is completed → DONE

Safety:
- Never run destructive commands (rm -rf, format, etc)
- Only work inside the created project folder

Current OS: ${platform}
Shell: Git Bash
`,
        tools: [
          {
            functionDeclarations: [commandExecutor],
          },
        ],
      },
    });

    if (result.functionCalls?.length) {
      const call = result.functionCalls[0];
      const response = await executeCommand(call.args);

      History.push({
        role: "model",
        parts: [{ functionCall: call }],
      });

      History.push({
        role: "user",
        parts: [
          {
            functionResponse: {
              name: call.name,
              response: { result: response },
            },
          },
        ],
      });

      continue;
    }
    if (result.text?.trim() === "DONE") {
      console.log("\n Website build completed successfully.\n");
      break;
    }

    /* ---------- If plain text (ignore but keep context) ---------- */
    History.push({
      role: "model",
      parts: [{ text: result.text }],
    });
  }
}

/* -------------------- User Interaction Loop -------------------- */
while (true) {
  const question = readlineSync.question("\nAsk me anything --> ");

  if (question.toLowerCase() === "exit") {
    console.log("👋 Exiting...");
    break;
  }

  History.push({
    role: "user",
    parts: [{ text: question }],
  });

  await buildWebsite();
}
