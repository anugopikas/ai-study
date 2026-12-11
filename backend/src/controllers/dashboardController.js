const StudyMaterial = require("../models/StudyMaterial");
const Quiz = require("../models/Quiz");
const QuizAttempt = require("../models/QuizAttempt");
const { getUserDashboardCache, setUserDashboardCache } = require("../services/cacheService");

async function getStats(req, res, next) {
  try {
    const userId = req.user.id;
    const cached = await getUserDashboardCache(userId);
    if (cached) {
      return res.json({ ...cached, cached: true });
    }

    const [totalMaterials, totalQuizzes, recentMaterials, attempts] = await Promise.all([
      StudyMaterial.countDocuments({ userId }),
      Quiz.countDocuments({ userId }),
      StudyMaterial.find({ userId })
        .select("title subject createdAt")
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
      QuizAttempt.find({ userId })
        .populate("quizId", "title difficulty")
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    const totalAttempts = attempts.length;
    const averageScore = totalAttempts
      ? Math.round(
          attempts.reduce((sum, item) => sum + (item.percentage ?? Math.round((item.score / (item.total || 1)) * 100)), 0) /
            totalAttempts
        )
      : 0;
    const bestScore = totalAttempts
      ? Math.max(...attempts.map((item) => item.percentage ?? Math.round((item.score / (item.total || 1)) * 100)))
      : 0;

    const recentActivity = [
      ...recentMaterials.map((mat) => ({
        id: mat._id,
        type: "material",
        title: mat.title,
        subtitle: `Uploaded in ${mat.subject || "General"}`,
        createdAt: mat.createdAt,
      })),
      ...attempts.slice(0, 5).map((att) => ({
        id: att._id,
        type: "quiz",
        title: att.quizId?.title || "Study Quiz",
        subtitle: `Scored ${att.score}/${att.total} (${att.percentage}%)`,
        createdAt: att.createdAt,
      })),
    ]
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 6);

    const completionPercentage = Math.min(
      100,
      Math.round((totalMaterials > 0 ? 30 : 0) + (totalQuizzes > 0 ? 20 : 0) + averageScore * 0.5)
    );

    const stats = {
      totalMaterials,
      totalQuizzes,
      totalAttempts,
      averageScore,
      bestScore,
      recentActivity,
      learningProgress: {
        completionPercentage,
        summary:
          totalAttempts > 0
            ? `You have completed ${totalAttempts} quiz attempt(s) with an average score of ${averageScore}%.`
            : "Upload study notes and take your first quiz to measure your mastery.",
      },
      cached: false,
    };

    await setUserDashboardCache(userId, stats);
    return res.json(stats);
  } catch (error) {
    return next(error);
  }
}

module.exports = { getStats };
