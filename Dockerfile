# ---- build ----
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY Directory.Build.props Onboarding.slnx ./
COPY src/Onboarding.Domain/Onboarding.Domain.csproj src/Onboarding.Domain/
COPY src/Onboarding.Application/Onboarding.Application.csproj src/Onboarding.Application/
COPY src/Onboarding.Infrastructure/Onboarding.Infrastructure.csproj src/Onboarding.Infrastructure/
COPY src/Onboarding.Api/Onboarding.Api.csproj src/Onboarding.Api/
RUN dotnet restore src/Onboarding.Api/Onboarding.Api.csproj
COPY src/ src/
RUN dotnet publish src/Onboarding.Api/Onboarding.Api.csproj -c Release -o /app --no-restore

# ---- test (docker compose --profile test run --rm api-tests) ----
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS test
WORKDIR /src
COPY . .
RUN dotnet restore Onboarding.slnx
ENTRYPOINT ["dotnet", "test", "Onboarding.slnx", "--no-restore", "--logger", "console;verbosity=normal"]

# ---- runtime ----
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
ENV ASPNETCORE_URLS=http://+:8080 \
    TZ=Asia/Bangkok
COPY --from=build /app .
RUN mkdir -p /data/attachments && chown $APP_UID /data/attachments
USER $APP_UID
EXPOSE 8080
ENTRYPOINT ["dotnet", "Onboarding.Api.dll"]
