import url from "./dashboardData.json?url";

const response = await fetch(url);
if (!response.ok) throw new Error("Unable to load dashboard data");
export default await response.json();
