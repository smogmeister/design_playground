import { findProblems } from "./rules";

const problems = await findProblems(process.cwd());
if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exitCode = 1;
}
