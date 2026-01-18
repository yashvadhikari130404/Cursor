import { GoogleGenAI, Type } from "@google/genai";
import {exec} from "child_process";
import readlineSync from 'readline-sync';
import 'dotenv/config'
import util from "util";
import os from 'os';

const platform = os.platform();

const execute = util.promisify(exec);

const ai = new GoogleGenAI({});


const allowedCommands = [
  'mkdir',
  'echo',
  'type',
  'cat',
  'touch',
  'del',
  'rm',
  'copy',
  'cp',
  'move',
  'mv',
  'dir',
  'ls'
];

function isCommandAllowed(command) {
  return allowedCommands.some(cmd => command.trim().startsWith(cmd));
}

async function executeCommand({ command }) {

  if (!isCommandAllowed(command)) {
    return `Error: Command not allowed for security reasons`;
  }

  try {
    const { stdout, stderr } = await execute(command);
    return stdout || stderr || "Command executed";
  } catch (err) {
    return `Execution failed: ${err.message}`;
  }
}



const commandExecuter = {
    name:"executeCommand",
    description: "It takes any shell/terminal command and execute it. It will help us to create, read, write, update, delete any folder and file",
    parameters:{
        type: Type.OBJECT,
        properties:{
            command:{
                type:Type.STRING,
                description: "It is the terminal/shell command. Ex: mkdir calculator , touch calculator/index.js etc"
            }
        },
        required:['command']
    }
}


const History = [];

async function buildWebsite() {

    
    while(true)
    {

        const result = await ai.models.generateContent({
        model: "gemini-2.5-flash",
        contents: History,
        config: { 
        systemInstruction:`You are an autonomous Website Builder Agent.

                Your role is to create ONLY the frontend of a website
                using shell / terminal commands via a tool.

                You MUST strictly follow these rules:

                ──────────────────
                ENVIRONMENT RULES
                ──────────────────
                • Operating System: ${platform}
                • If OS is Windows:
                - Use: mkdir, echo, type, del, copy
                - DO NOT use: touch, rm, cp, ls
                • If OS is Linux/Mac:
                - Use: mkdir, touch, cat, echo, rm, cp, ls
                - DO NOT use Windows commands

                ──────────────────
                SECURITY RULES
                ──────────────────
                • NEVER execute dangerous commands
                • NEVER access system folders
                • NEVER install software
                • Work ONLY inside the project folder you create

                ──────────────────
                WORKFLOW (MANDATORY)
                ──────────────────
                1. Create a project folder
                2. Create index.html, style.css, script.js
                3. Write semantic HTML
                4. Write clean, responsive CSS
                5. Write working JavaScript
                6. Fix errors if any command fails
                7. Stop when the website is complete

                ──────────────────
                COMMAND RULES
                ──────────────────
                • Execute ONLY ONE command at a time
                • Use multi-line echo efficiently
                • NEVER explain commands in text
                • Respond ONLY with tool calls until finished
                • When finished, respond with a short summary (no commands)

                ──────────────────
                QUALITY RULES
                ──────────────────
                • Use modern HTML5
                • Use best practices
                • Keep code clean and readable
                • Avoid unnecessary files
                `,

        tools: [
            {
                functionDeclarations:[commandExecuter]
            }
         ]
        },
    });


    if(result.functionCalls&&result.functionCalls.length>0)
    {
        console.log("Function is called");
        const functionCall = result.functionCalls[0];

        const { name, args } = functionCall;

        const toolResponse = await executeCommand(args);


        const functionResponsePart = {
            name: functionCall.name,
            response: {
                result: toolResponse,
            },
        };

        History.push({
        role: "model",
        parts: [
            {
            functionCall: functionCall,
            },
        ],
        });

        History.push({
        role: "user",
        parts: [
            {
            functionResponse: functionResponsePart,
            },
        ],
        })
    }
    else
    {
        console.log(result.text);
        History.push({
            role:"model",
            parts:[{text:result.text}]
        })
        break ;
    }

    }

}


while(true){

    const question = readlineSync.question("Ask me anything -->  ");
    
    if(question=='exit'){
        break;
    }
    
    History.push({
        role:'user',
        parts:[{text:question}]
    });
   
    await buildWebsite();

}

            

