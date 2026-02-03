import { GoogleGenAI, Type } from "@google/genai";
import { exec } from "child_process";
import readlineSync from "readline-sync";
import "dotenv/config";
import util from "util";
import os from "os";

const platform = os.platform();
const execute = util.promisify(exec);

const ai = new GoogleGenAI({});


const allowedCommands = [
  "mkdir",
  "type",
  "del",
  "copy",
  "move",
  "dir"
];

function isCommandAllowed(command) {
  return allowedCommands.some(cmd =>
    command.trim().toLowerCase().startsWith(cmd)
  );
}


async function executeCommand({ command }) {
  if (!isCommandAllowed(command)) {
    return " Error: Command not allowed for security reasons";
  }

  try {
    const { stdout, stderr } = await execute(command, {
      shell: true,
      windowsHide: true
    });

    return stdout || stderr || " Command executed successfully";
  } catch (err) {
    return ` Execution failed: ${err.message}`;
  }
}

const commandExecuter = {
  name: "executeCommand",
  description:
    "Executes a safe shell command to create/read/write frontend files",
  parameters: {
    type: Type.OBJECT,
    properties: {
      command: {
        type: Type.STRING,
        description:
          "Windows shell command (mkdir, type, del, copy, move, dir)"
      }
    },
    required: ["command"]
  }
};


const History = [];

async function buildWebsite() {
  while (true) {
    const result = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: History,
      config: {
        systemInstruction: `
                You are an autonomous Website Builder Agent.

                You MUST STRICTLY follow these rules:

                ──────────────────
                ENVIRONMENT
                ──────────────────
                • OS: Windows
                • Allowed commands ONLY:
                - mkdir
                - type
                - del
                - copy
                - move
                - dir
                • NEVER use echo
                • NEVER use touch, rm, cp, ls

                ──────────────────
                FILE WRITING RULES
                ──────────────────
                • ALWAYS write files using:
                type NUL > filename
                type content.txt >> filename
                • NEVER use echo for HTML/CSS/JS
                • Preserve formatting and indentation

                ──────────────────
                WORKFLOW (MANDATORY)
                ──────────────────
                1. Create a project folder
                2. Create index.html, style.css, script.js
                3. Write valid semantic HTML5
                4. Write clean responsive CSS
                5. Write working JavaScript
                6. Fix errors if any command fails
                7. Stop when website is complete

                ──────────────────
                COMMAND RULES
                ──────────────────
                • Execute ONLY ONE command at a time
                • Respond ONLY with tool calls until finished
                • NO explanations during execution
                • Final message = short summary only

                ──────────────────
                QUALITY RULES
                ──────────────────
                • Modern best practices
                • Clean readable code
                • Avoid unnecessary files
        `,
        tools: [
          {
            functionDeclarations: [commandExecuter]
          }
        ]
      }
    });

    if (result.functionCalls && result.functionCalls.length > 0) {
      const functionCall = result.functionCalls[0];
      const toolResult = await executeCommand(functionCall.args);

      History.push({
        role: "model",
        parts: [{ functionCall }]
      });

      History.push({
        role: "user",
        parts: [
          {
            functionResponse: {
              name: functionCall.name,
              response: { result: toolResult }
            }
          }
        ]
      });
    } else {
      console.log("\n BUILD COMPLETE:\n", result.text);
      History.push({
        role: "model",
        parts: [{ text: result.text }]
      });
      break;
    }
  }
}


while (true) {
  const question = readlineSync.question("Ask me anything --> ");

  if (question.toLowerCase() === "exit") {
    console.log("👋 Exiting...");
    break;
  }

  History.push({
    role: "user",
    parts: [{ text: question }]
  });

  await buildWebsite();
}
