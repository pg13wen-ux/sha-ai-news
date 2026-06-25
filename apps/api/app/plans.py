from pydantic import BaseModel


class Plan(BaseModel):
    id: str
    name: str
    price: float
    quota: int
    description: str
    isTrial: bool = False


PLANS: dict[str, Plan] = {
    "trial": Plan(id="trial", name="Trial", price=0, quota=10, description="免费试用额度，仅首次注册赠送", isTrial=True),
    "starter": Plan(id="starter", name="Starter", price=19.9, quota=100, description="适合轻量自用和小规模测试"),
    "growth": Plan(id="growth", name="Growth", price=49.9, quota=300, description="适合稳定日更和多模块试用"),
    "pro": Plan(id="pro", name="Pro", price=99, quota=800, description="适合高频生成和小团队试用"),
}


def list_plans() -> list[Plan]:
    return list(PLANS.values())


def get_plan(plan_id: str) -> Plan | None:
    return PLANS.get(plan_id)
