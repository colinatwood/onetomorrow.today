// Compare both public hosts after the production deployment, never during PR previews.
const {spawnSync} = require("node:child_process");
for(const host of ["onetomorrow.today","www.onetomorrow.today"]){
  console.log("Checking " + host);
  const check = spawnSync(process.execPath, [require.resolve("./smoke-live.js")],
    {stdio:"inherit",env:{...process.env,SITE_ORIGIN:"https://"+host,VERIFY_CONTENT:"1"},timeout:90000});
  if(check.status !== 0) process.exitCode = 1;
}
