const request = require("supertest");
const { setupTestEnv, makeAuthHeader } = require("./testHelpers");

setupTestEnv();

jest.mock("../src/models/StudyMaterial");
jest.mock("../src/services/ragService", () => ({
  indexMaterialChunks: jest.fn(),
  askWithRag: jest.fn(),
}));
jest.mock("../src/services/pineconeService", () => ({
  isPineconeConfigured: jest.fn(() => true),
  deleteMaterialVectors: jest.fn().mockResolvedValue(undefined),
}));
jest.mock("../src/services/cacheService", () => ({
  getUserMaterialsCache: jest.fn().mockResolvedValue(null),
  setUserMaterialsCache: jest.fn().mockResolvedValue(true),
  invalidateUserCaches: jest.fn().mockResolvedValue(true),
}));

const StudyMaterial = require("../src/models/StudyMaterial");
const ragService = require("../src/services/ragService");
const pineconeService = require("../src/services/pineconeService");
const cacheService = require("../src/services/cacheService");
const app = require("../src/app");

const USER_A = { id: "507f1f77bcf86cd799439011", email: "a@example.com", name: "User A" };
const USER_B = { id: "507f1f77bcf86cd799439022", email: "b@example.com", name: "User B" };

describe("Study Materials API", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("uploads a valid text study material and indexes chunks", async () => {
    const createdDoc = {
      _id: "507f1f77bcf86cd799439099",
      userId: USER_A.id,
      title: "DBMS Normalization",
      subject: "DBMS",
      fileName: "dbms.txt",
      fileType: "txt",
      preview: "Normalization organizes relational database tables...",
      pageCount: 1,
      chunkCount: 1,
      vectorIndexed: false,
      vectorIds: [],
      createdAt: new Date("2026-01-01T00:00:00Z"),
      save: jest.fn().mockResolvedValue(true),
    };
    StudyMaterial.create.mockResolvedValue(createdDoc);
    ragService.indexMaterialChunks.mockResolvedValue({
      vectorIndexed: true,
      vectorIds: ["507f1f77bcf86cd799439099_chunk_0"],
    });

    const res = await request(app)
      .post("/api/materials/upload")
      .set("Authorization", makeAuthHeader(USER_A))
      .field("title", "DBMS Normalization")
      .field("subject", "DBMS")
      .attach("file", Buffer.from("Normalization organizes relational database tables to reduce redundancy."), {
        filename: "dbms.txt",
        contentType: "text/plain",
      });

    expect(res.status).toBe(201);
    expect(res.body.material.title).toBe("DBMS Normalization");
    expect(res.body.material.vectorIndexed).toBe(true);
    expect(ragService.indexMaterialChunks).toHaveBeenCalledTimes(1);
  });

  test("rejects unsupported file, corrupt PDF, and empty document cleanly with 400", async () => {
    const badFileRes = await request(app)
      .post("/api/materials/upload")
      .set("Authorization", makeAuthHeader(USER_A))
      .attach("file", Buffer.from("binary"), {
        filename: "script.exe",
        contentType: "application/x-msdownload",
      });

    expect(badFileRes.status).toBe(400);
    expect(badFileRes.body.message).toMatch(/unsupported file type/i);

    const corruptPdfRes = await request(app)
      .post("/api/materials/upload")
      .set("Authorization", makeAuthHeader(USER_A))
      .attach("file", Buffer.from("not-really-a-pdf"), {
        filename: "broken.pdf",
        contentType: "application/pdf",
      });
    expect(corruptPdfRes.status).toBe(400);
    expect(corruptPdfRes.body.message).toMatch(/could not parse/i);

    const emptyRes = await request(app)
      .post("/api/materials/upload")
      .set("Authorization", makeAuthHeader(USER_A))
      .send({ title: "Empty", content: "   " });

    expect(emptyRes.status).toBe(400);
  });

  test("edits an owned study material, re-indexes vectors, and invalidates cache", async () => {
    const materialDoc = {
      _id: "507f1f77bcf86cd799439099",
      userId: USER_A.id,
      title: "Old Title",
      subject: "DBMS",
      fileName: "",
      fileType: "note",
      content: "Old content about SQL.",
      preview: "Old content about SQL.",
      pageCount: 1,
      chunkCount: 1,
      vectorIndexed: true,
      vectorIds: ["507f1f77bcf86cd799439099_chunk_0"],
      createdAt: new Date("2026-01-01T00:00:00Z"),
      updatedAt: new Date("2026-01-02T00:00:00Z"),
      save: jest.fn().mockResolvedValue(true),
    };
    StudyMaterial.findById.mockResolvedValue(materialDoc);
    ragService.indexMaterialChunks.mockResolvedValue({
      vectorIndexed: true,
      vectorIds: ["507f1f77bcf86cd799439099_chunk_0_v2"],
    });

    const editAsB = await request(app)
      .put("/api/materials/507f1f77bcf86cd799439099")
      .set("Authorization", makeAuthHeader(USER_B))
      .send({ title: "Hacked" });
    expect(editAsB.status).toBe(403);

    const editAsA = await request(app)
      .put("/api/materials/507f1f77bcf86cd799439099")
      .set("Authorization", makeAuthHeader(USER_A))
      .send({ title: "Updated DBMS", subject: "Databases", content: "Updated content on 3NF and BCNF." });

    expect(editAsA.status).toBe(200);
    expect(editAsA.body.material.title).toBe("Updated DBMS");
    expect(editAsA.body.material.content).toBe("Updated content on 3NF and BCNF.");
    expect(pineconeService.deleteMaterialVectors).toHaveBeenCalledWith({
      userId: USER_A.id,
      vectorIds: ["507f1f77bcf86cd799439099_chunk_0"],
    });
    expect(ragService.indexMaterialChunks).toHaveBeenCalledTimes(1);
    expect(cacheService.invalidateUserCaches).toHaveBeenCalledWith(USER_A.id);
  });

  test("blocks cross-user document access and deletes vectors for owner", async () => {
    const ownedByA = {
      _id: "507f1f77bcf86cd799439099",
      userId: USER_A.id,
      title: "Private Java Notes",
      vectorIds: ["507f1f77bcf86cd799439099_chunk_0"],
    };

    StudyMaterial.findById.mockReturnValue({
      select: jest.fn().mockReturnValue({
        lean: jest.fn().mockResolvedValue(ownedByA),
      }),
    });

    const getAsB = await request(app)
      .get("/api/materials/507f1f77bcf86cd799439099")
      .set("Authorization", makeAuthHeader(USER_B));
    expect(getAsB.status).toBe(403);

    StudyMaterial.findById.mockResolvedValue(ownedByA);
    const delAsB = await request(app)
      .delete("/api/materials/507f1f77bcf86cd799439099")
      .set("Authorization", makeAuthHeader(USER_B));
    expect(delAsB.status).toBe(403);

    StudyMaterial.deleteOne.mockResolvedValue({ deletedCount: 1 });
    const delAsA = await request(app)
      .delete("/api/materials/507f1f77bcf86cd799439099")
      .set("Authorization", makeAuthHeader(USER_A));
    expect(delAsA.status).toBe(200);
    expect(pineconeService.deleteMaterialVectors).toHaveBeenCalledWith({
      userId: USER_A.id,
      vectorIds: ["507f1f77bcf86cd799439099_chunk_0"],
    });
  });
});
