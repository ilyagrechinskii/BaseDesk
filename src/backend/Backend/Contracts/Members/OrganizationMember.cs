using Backend.Contracts.Members;
using Backend.Domain.Organizations;

namespace Backend.Domain.Members;

public class OrganizationMember
{
    public Guid Id { get; set; }
    public Guid OrganizationId { get; set; }

    /// <summary>
    /// Идентификатор пользователя. Пока сущность User/Identity не определена,
    /// используется Guid как заглушка. Заменить на FK, когда появится User.
    /// </summary>
    public Guid UserId { get; set; }

    public OrganizationRole Role { get; set; }

    public Organization Organization { get; set; } = null!;
}