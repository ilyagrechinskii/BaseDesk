FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY Backend.csproj ./
RUN dotnet restore Backend.csproj
COPY . .
RUN dotnet publish Backend.csproj -c Release --no-restore -o /output

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /output .
USER $APP_UID
EXPOSE 8080
ENTRYPOINT ["dotnet", "Backend.dll"]
