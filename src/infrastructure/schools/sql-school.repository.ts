import type { ConnectionPool } from "mssql";
import type { SchoolRepository } from "../../application/schools/ports/school-repository";
import type { CreateSchoolDto, UpdateSchoolDto } from "../../application/schools/dtos/school";
import type { School } from "../../domain/schools/school";

type PoolProvider = () => Promise<ConnectionPool>;
type SqlDriver = typeof import("mssql");

export class SqlSchoolRepository implements SchoolRepository {
  constructor(
    private readonly getPool: PoolProvider,
    private readonly sql: SqlDriver,
  ) {}

  async listSchools(tenantId: string): Promise<School[]> {
    const pool = await this.getPool();
    return (
      await pool.request().input("tenantId", this.sql.BigInt, tenantId).query(`
    SELECT id,tenant_id AS tenantId,school_code AS schoolCode,name,address,phone,email,board,timezone,currency,is_active AS isActive,created_at AS createdAt
    FROM dbo.erp_mas_school WHERE tenant_id=@tenantId ORDER BY name`)
    ).recordset as School[];
  }

  async getSchool(
    tenantId: string,
    id: number,
  ): Promise<School | undefined> {
    const pool = await this.getPool();
    return (
      await pool
        .request()
        .input("tenantId", this.sql.BigInt, tenantId)
        .input("id", this.sql.BigInt, id).query(`
    SELECT id,tenant_id AS tenantId,school_code AS schoolCode,name,address,phone,email,board,timezone,currency,is_active AS isActive,created_at AS createdAt
    FROM dbo.erp_mas_school WHERE tenant_id=@tenantId AND id=@id`)
    ).recordset[0] as School | undefined;
  }

  async createSchool(
    tenantId: string,
    data: CreateSchoolDto,
  ): Promise<School> {
    const pool = await this.getPool();
    return (
      await pool
        .request()
        .input("tenantId", this.sql.BigInt, tenantId)
        .input("schoolCode", this.sql.VarChar(30), data.schoolCode)
        .input("name", this.sql.NVarChar(400), data.name)
        .input("sname", this.sql.VarChar(30), data.name.slice(0, 30))
        .input("address", this.sql.NVarChar(1000), data.address)
        .input("phone", this.sql.VarChar(20), data.phone)
        .input("email", this.sql.VarChar(150), data.email)
        .input("board", this.sql.VarChar(50), data.board)
        .input("timezone", this.sql.VarChar(60), data.timezone)
        .input("currency", this.sql.VarChar(10), data.currency)
        .query(`INSERT dbo.erp_mas_school (tenant_id,school_code,name,sname,address,phone,email,board,timezone,currency)
      OUTPUT INSERTED.id,INSERTED.tenant_id AS tenantId,INSERTED.school_code AS schoolCode,INSERTED.name,INSERTED.is_active AS isActive
      VALUES (@tenantId,@schoolCode,@name,@sname,@address,@phone,@email,@board,@timezone,@currency)`)
    ).recordset[0] as School;
  }

  async updateSchool(
    tenantId: string,
    id: number,
    data: UpdateSchoolDto,
  ): Promise<School | undefined> {
    const pool = await this.getPool();
    const result = await pool
      .request()
      .input("tenantId", this.sql.BigInt, tenantId)
      .input("id", this.sql.BigInt, id)
      .input("name", this.sql.NVarChar(400), data.name)
      .input("sname", this.sql.VarChar(30), data.name.slice(0, 30))
      .input("address", this.sql.NVarChar(1000), data.address)
      .input("phone", this.sql.VarChar(20), data.phone)
      .input("email", this.sql.VarChar(150), data.email)
      .input("board", this.sql.VarChar(50), data.board)
      .input("timezone", this.sql.VarChar(60), data.timezone)
      .input("currency", this.sql.VarChar(10), data.currency)
      .input("isActive", this.sql.Bit, data.isActive)
      .query(`UPDATE dbo.erp_mas_school SET name=@name,sname=@sname,address=@address,phone=@phone,email=@email,board=@board,timezone=@timezone,currency=@currency,is_active=@isActive
      OUTPUT INSERTED.id,INSERTED.school_code AS schoolCode,INSERTED.name,INSERTED.is_active AS isActive
      WHERE tenant_id=@tenantId AND id=@id`);
    return result.recordset[0] as School | undefined;
  }
}
