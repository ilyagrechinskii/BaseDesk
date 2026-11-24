using System.Text.Json;
using System.Text.Json.Serialization;
using Backend.Data;
using Backend.Errors;
using Microsoft.AspNetCore.Mvc.ModelBinding.Metadata;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers(options => options.ModelMetadataDetailsProviders.Add(new SystemTextJsonValidationMetadataProvider()))
    .AddJsonOptions(options =>
{
    options.JsonSerializerOptions.UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow;
    options.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter(JsonNamingPolicy.CamelCase, allowIntegerValues: false));
});
builder.Services.AddProblemDetails();
builder.Services.Configure<JsonOptions>(options => options.AllowInputFormatterExceptionMessages = false);
builder.Services.AddExceptionHandler<ApiExceptionHandler>();
builder.Services.AddCors(options => options.AddDefaultPolicy(policy =>
    policy.WithOrigins("basedesk://app").AllowAnyHeader().AllowAnyMethod()));
builder.Services.AddDbContext<BaseDeskDb>(options =>
    options.UseNpgsql(builder.Configuration.GetConnectionString("BaseDesk")));

var app = builder.Build();

app.UseExceptionHandler();
app.UseStatusCodePages();
app.UseCors();
app.MapControllers();
app.MapGet("/api/health", () => Results.Ok(new { application = "BaseDesk", status = "ok" }));
app.Run();
