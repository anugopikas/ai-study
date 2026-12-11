const { cacheGet, cacheSet, cacheDelete } = require("../config/redis");

function materialsKey(userId) {
  return `user:${userId}:materials`;
}

function dashboardKey(userId) {
  return `user:${userId}:dashboard`;
}

async function getUserMaterialsCache(userId) {
  return cacheGet(materialsKey(userId));
}

async function setUserMaterialsCache(userId, materials) {
  return cacheSet(materialsKey(userId), materials, 300);
}

async function getUserDashboardCache(userId) {
  return cacheGet(dashboardKey(userId));
}

async function setUserDashboardCache(userId, stats) {
  return cacheSet(dashboardKey(userId), stats, 120);
}

async function invalidateUserCaches(userId) {
  return cacheDelete([materialsKey(userId), dashboardKey(userId)]);
}

module.exports = {
  materialsKey,
  dashboardKey,
  getUserMaterialsCache,
  setUserMaterialsCache,
  getUserDashboardCache,
  setUserDashboardCache,
  invalidateUserCaches,
};
