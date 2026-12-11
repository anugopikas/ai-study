const mongoose = require("mongoose");
const StudyMaterial = require("../models/StudyMaterial");
const { validateMaterialUpload, validateMaterialUpdate } = require("../validators/materialValidator");
const { extractDocumentText, splitTextIntoChunks } = require("../services/documentService");
const { indexMaterialChunks } = require("../services/ragService");
const { deleteMaterialVectors } = require("../services/pineconeService");
const {
  getUserMaterialsCache,
  setUserMaterialsCache,
  invalidateUserCaches,
} = require("../services/cacheService");

function formatMaterialSummary(material) {
  return {
    _id: material._id,
    title: material.title,
    subject: material.subject,
    fileName: material.fileName,
    fileType: material.fileType,
    preview: material.preview,
    pageCount: material.pageCount,
    chunkCount: material.chunkCount,
    vectorIndexed: material.vectorIndexed,
    createdAt: material.createdAt,
    updatedAt: material.updatedAt,
  };
}

async function uploadMaterial(req, res, next) {
  try {
    const validationError = validateMaterialUpload(req);
    if (validationError) {
      return res.status(400).json({ message: validationError });
    }

    const extracted = await extractDocumentText(req.file, req.body?.content);
    const title =
      (req.body?.title || "").trim() ||
      (extracted.fileName ? extracted.fileName.replace(/\.[^.]+$/, "") : "Untitled Study Note");
    const subject = (req.body?.subject || "").trim() || "General";

    const chunks = splitTextIntoChunks(extracted.text, {
      chunkSize: 800,
      overlap: 120,
      pageCount: extracted.pageCount,
    });

    const material = await StudyMaterial.create({
      userId: req.user.id,
      title,
      subject,
      fileName: extracted.fileName,
      fileType: extracted.fileType,
      content: extracted.text,
      preview: extracted.text.slice(0, 220),
      pageCount: extracted.pageCount,
      chunkCount: chunks.length,
      vectorIndexed: false,
      vectorIds: [],
    });

    const indexResult = await indexMaterialChunks({
      userId: req.user.id,
      materialId: material._id,
      title: material.title,
      chunks,
    });

    if (indexResult.vectorIndexed) {
      material.vectorIndexed = true;
      material.vectorIds = indexResult.vectorIds;
      await material.save();
    }

    await invalidateUserCaches(req.user.id);

    return res.status(201).json({
      message: "Study material uploaded successfully.",
      material: formatMaterialSummary(material),
    });
  } catch (error) {
    return next(error);
  }
}

async function listMaterials(req, res, next) {
  try {
    const userId = req.user.id;
    const cached = await getUserMaterialsCache(userId);
    if (cached) {
      return res.json({ materials: cached, cached: true });
    }

    const materials = await StudyMaterial.find({ userId })
      .select("-content -vectorIds")
      .sort({ createdAt: -1 })
      .lean();

    await setUserMaterialsCache(userId, materials);
    return res.json({ materials, cached: false });
  } catch (error) {
    return next(error);
  }
}

async function getMaterialById(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid material ID." });
    }
    const material = await StudyMaterial.findById(req.params.id).select("-vectorIds").lean();
    if (!material) {
      return res.status(404).json({ message: "Study material not found." });
    }
    if (String(material.userId) !== String(req.user.id)) {
      return res.status(403).json({ message: "You do not have permission to access this study material." });
    }
    return res.json({ material });
  } catch (error) {
    return next(error);
  }
}

async function updateMaterial(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid material ID." });
    }

    const validationError = validateMaterialUpdate(req.body);
    if (validationError) {
      return res.status(400).json({ message: validationError });
    }

    const material = await StudyMaterial.findById(req.params.id);
    if (!material) {
      return res.status(404).json({ message: "Study material not found." });
    }
    if (String(material.userId) !== String(req.user.id)) {
      return res.status(403).json({ message: "You do not have permission to edit this study material." });
    }

    const titleChanged = req.body.title !== undefined && req.body.title.trim() !== material.title;
    const contentChanged = req.body.content !== undefined && req.body.content.trim() !== material.content;

    if (req.body.title !== undefined) {
      material.title = req.body.title.trim();
    }
    if (req.body.subject !== undefined) {
      material.subject = req.body.subject.trim() || "General";
    }
    if (req.body.content !== undefined) {
      material.content = req.body.content.trim();
      material.preview = material.content.slice(0, 220);
    }

    if (titleChanged || contentChanged) {
      const chunks = splitTextIntoChunks(material.content, {
        chunkSize: 800,
        overlap: 120,
        pageCount: material.pageCount || 1,
      });
      material.chunkCount = chunks.length;

      if (material.vectorIds?.length) {
        await deleteMaterialVectors({ userId: req.user.id, vectorIds: material.vectorIds }).catch(() => {});
      }

      const indexResult = await indexMaterialChunks({
        userId: req.user.id,
        materialId: material._id,
        title: material.title,
        chunks,
      });

      material.vectorIndexed = Boolean(indexResult.vectorIndexed);
      material.vectorIds = indexResult.vectorIds || [];
    }

    await material.save();
    await invalidateUserCaches(req.user.id);

    return res.json({
      message: "Study material updated successfully.",
      material: {
        ...formatMaterialSummary(material),
        content: material.content,
      },
    });
  } catch (error) {
    return next(error);
  }
}

async function deleteMaterial(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "Invalid material ID." });
    }
    const material = await StudyMaterial.findById(req.params.id);
    if (!material) {
      return res.status(404).json({ message: "Study material not found." });
    }
    if (String(material.userId) !== String(req.user.id)) {
      return res.status(403).json({ message: "You do not have permission to delete this study material." });
    }

    if (material.vectorIds?.length) {
      await deleteMaterialVectors({ userId: req.user.id, vectorIds: material.vectorIds }).catch(() => {});
    }

    await StudyMaterial.deleteOne({ _id: material._id });
    await invalidateUserCaches(req.user.id);

    return res.json({ message: "Study material deleted successfully." });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  uploadMaterial,
  listMaterials,
  getMaterialById,
  updateMaterial,
  deleteMaterial,
};
