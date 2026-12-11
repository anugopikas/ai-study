const express = require("express");
const materialController = require("../controllers/materialController");
const { authenticate } = require("../middleware/authMiddleware");
const { upload } = require("../middleware/uploadMiddleware");

const router = express.Router();

router.use(authenticate);
router.post("/upload", upload.single("file"), materialController.uploadMaterial);
router.get("/", materialController.listMaterials);
router.get("/:id", materialController.getMaterialById);
router.put("/:id", materialController.updateMaterial);
router.patch("/:id", materialController.updateMaterial);
router.delete("/:id", materialController.deleteMaterial);

module.exports = router;
